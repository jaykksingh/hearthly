import type { Tone } from "@/components/ui/Pill";
import { DEMO_NOW, demoUser } from "@/lib/demo-user";
import { iso } from "@/features/ops/demo";
import { PAYMENTS, PAYMENT_ROWS } from "./data";
import type { PayoutRow } from "@/features/payouts/types";
import type {
  PaymentMethod,
  PaymentRow,
  PaymentStatus,
  ReconciliationRow,
  RefundRow,
} from "./types";
import { formatDateTime, formatMoney } from "@/lib/format";
import { rupeesToPaise } from "@/lib/money";

export const rupees = (paise: number) => formatMoney(paise / 100);

export const methodLabel: Record<PaymentMethod, string> = {
  upi: "UPI",
  autopay: "AutoPay",
};

export const paymentStatus: Record<
  PaymentStatus,
  { label: string; tone: Tone }
> = {
  paid: { label: "Paid", tone: "success" },
  debited: { label: "Debited", tone: "success" },
  awaiting: { label: "Awaiting payment", tone: "warning" },
  debit_failed: { label: "Debit failed", tone: "danger" },
  refunded: { label: "Refunded", tone: "neutral" },
};

/** Maker-checker: the person who raised a refund cannot decide it. */
export function refundDecision(
  r: Pick<RefundRow, "status" | "requested_by">,
  staffId: string,
): { canDecide: boolean; reason: string | null } {
  if (r.status !== "pending_approval")
    return { canDecide: false, reason: "already decided" };
  if (r.requested_by.id === staffId)
    return { canDecide: false, reason: "needs a second approver" };
  return { canDecide: true, reason: null };
}

/** Validates the refund form; returns paise or an error message. */
export function parseRefundAmount(
  input: string,
  maxPaise: number | null,
): { paise: number } | { error: string } {
  const paise = rupeesToPaise(input);
  if (paise === null || paise <= 0)
    return { error: "Enter an amount in rupees, for example 199 or 199.50." };
  if (maxPaise !== null && paise > maxPaise)
    return { error: `The most you can refund is ${rupees(maxPaise)}.` };
  return { paise };
}

const esc = (v: string | number) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** ADM-FIN-04: daily reconciliation CSV. Amounts in rupees with two decimals; money out is negative. */
export function reconciliationCsv(rows: ReconciliationRow[]): string {
  const head = [
    "Type",
    "Reference",
    "Booking",
    "Party",
    "Method",
    "Amount (INR)",
    "Status",
    "Time (IST)",
  ];
  const sorted = [...rows].sort((a, b) => +new Date(a.at) - +new Date(b.at));
  const body = sorted.map((r) =>
    [
      r.kind,
      r.reference,
      r.booking_ref,
      r.party,
      r.method,
      (r.amount_paise / 100).toFixed(2),
      r.status,
      formatDateTime(r.at),
    ]
      .map(esc)
      .join(","),
  );
  return [head.join(","), ...body].join("\n");
}

export type PaymentFilter = "" | "upi" | "autopay" | "pending";

export function filterPayments(
  rows: PaymentRow[],
  filter: PaymentFilter,
  q: string,
) {
  const term = q.toLowerCase().trim().replace(/^#/, "");
  return rows.filter((r) => {
    if (filter === "upi" && r.method !== "upi") return false;
    if (filter === "autopay" && r.method !== "autopay") return false;
    if (
      filter === "pending" &&
      r.status !== "awaiting" &&
      r.status !== "debit_failed"
    )
      return false;
    if (term) {
      const hay =
        `${r.booking_ref} ${r.customer.name} ${r.customer.phone} ${r.title}`.toLowerCase();
      if (!hay.includes(term)) return false;
    }
    return true;
  });
}

/** Amount still refundable on a booking, or null when the booking is unknown or unpaid. */
export function refundableFor(
  ref: string,
  refunds: RefundRow[],
): number | null {
  const key = ref.trim().toUpperCase().replace(/^#/, "BK-");
  const p = PAYMENTS.find((x) => `BK-${x.num}` === key);
  if (!p || p.status === "awaiting" || p.status === "debit_failed") return null;
  const done = refunds
    .filter((r) => r.booking_ref === key && r.status !== "rejected")
    .reduce((a, r) => a + r.amount_paise, 0);
  return Math.max(0, p.amount * 100 - done);
}

/** Raise a refund for approval by a second person (maker-checker). */
export function newRefund(
  refunds: RefundRow[],
  a: { booking_ref: string; amount_paise: number; reason: string },
  now: number = DEMO_NOW,
): { refund: RefundRow } | { error: string } {
  const key = a.booking_ref.trim().toUpperCase().replace(/^#/, "BK-");
  const p = PAYMENTS.find((x) => `BK-${x.num}` === key);
  if (!p) return { error: "No payment found for that booking." };
  const max = refundableFor(key, refunds);
  if (max === null) return { error: "That booking has not been paid yet." };
  if (a.amount_paise > max)
    return { error: `The most you can refund is ${rupees(max)}.` };
  return {
    refund: {
      id: `rf-${refunds.length + 1}`,
      payment_id: `pay-${p.num}`,
      booking_ref: key,
      title: p.title,
      customer_name: PAYMENT_ROWS.find((r) => r.booking_ref === key)!.customer
        .name,
      amount_paise: a.amount_paise,
      reason: a.reason,
      status: "pending_approval",
      requested_by: {
        id: demoUser.id,
        name: `${demoUser.full_name} (${demoUser.staff_role === "finance" ? "finance" : "admin"})`,
      },
      requested_at: iso(now),
      decided_by: null,
      decided_at: null,
      decision_note: null,
    },
  };
}

/** Approve or reject; refuses the maker (SELF_APPROVAL) and already decided refunds. */
export function decideRefund(
  refunds: RefundRow[],
  id: string,
  action: "approve" | "reject",
  note: string,
  staff: { id: string; name: string } = {
    id: demoUser.id,
    name: demoUser.full_name,
  },
  now: number = DEMO_NOW,
): RefundRow[] {
  return refunds.map((r) => {
    if (r.id !== id || !refundDecision(r, staff.id).canDecide) return r;
    return {
      ...r,
      status: action === "approve" ? "approved" : "rejected",
      decided_by: { id: staff.id, name: staff.name },
      decided_at: iso(now),
      decision_note: action === "reject" ? note : null,
    };
  });
}

/** ADM-FIN-04 rows: payments, approved refunds and settled payouts for the day. */
export function buildReconciliation(
  refunds: RefundRow[],
  payouts: PayoutRow[],
): ReconciliationRow[] {
  const rows: ReconciliationRow[] = [];
  for (const r of PAYMENT_ROWS.slice(0, 20)) {
    if (!r.paid_at) continue;
    rows.push({
      kind: "payment",
      reference: `6304${String(18227100 + Number(r.booking_ref.slice(3))).padStart(8, "0")}`,
      booking_ref: r.booking_ref,
      party: r.customer.name,
      method: methodLabel[r.method],
      amount_paise: r.amount_paise + r.tip_paise,
      status: r.status,
      at: r.paid_at,
    });
  }
  for (const f of refunds.filter((x) => x.status === "approved"))
    rows.push({
      kind: "refund",
      reference: f.id,
      booking_ref: f.booking_ref,
      party: f.customer_name,
      method: "UPI",
      amount_paise: -f.amount_paise,
      status: "approved",
      at: f.decided_at ?? iso(DEMO_NOW),
    });
  for (const p of payouts.filter((x) => x.status !== "pending").slice(0, 15))
    rows.push({
      kind: "payout",
      reference: p.utr ?? p.id,
      booking_ref: "",
      party: p.worker.name,
      method: "UPI",
      amount_paise: -p.amount_paise,
      status: p.status,
      at: iso(DEMO_NOW - (p.batch === "10:00 AM" ? 5 : 3) * 3_600_000),
    });
  return rows;
}
