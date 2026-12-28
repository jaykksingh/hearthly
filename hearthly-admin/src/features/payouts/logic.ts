import type { StaffRole } from "@/types";
import { canDoMoney } from "@/lib/access";
import type {
  PayoutBatch,
  PayoutFailure,
  PayoutRow,
  PayoutStatus,
} from "./types";
import { PAYOUT_BASE, dueAt } from "./data";

export const canManagePayouts = (r: StaffRole) => canDoMoney(r);
export const failureText: Record<PayoutFailure, string> = {
  upi_inactive: "UPI ID inactive",
  name_mismatch: "Name on UPI does not match the worker",
  bank_limit: "Bank limit reached",
};

export const payoutTabs: { id: "all" | PayoutStatus; label: string }[] = [
  { id: "all", label: "All" },
  { id: "sent", label: "Sent" },
  { id: "pending", label: "Pending" },
  { id: "failed", label: "Failed" },
];

/** A name mismatch cannot be retried until the worker fixes the UPI ID. */
export const isRetryable = (p: PayoutRow) =>
  p.status === "failed" && p.failure !== "name_mismatch";

/** Retry moves a failed payout into the next batch (6:00 PM). */
export function retryPayout(list: PayoutRow[], id: string): PayoutRow[] {
  return list.map((p) =>
    p.id === id && isRetryable(p)
      ? {
          ...p,
          status: "pending",
          failure: null,
          batch: "6:00 PM",
          due_at: dueAt("6:00 PM"),
        }
      : p,
  );
}

export function retryAll(list: PayoutRow[]): {
  list: PayoutRow[];
  retried: number;
  blocked: number;
} {
  let retried = 0;
  let blocked = 0;
  const next = list.map((p) => {
    if (p.status !== "failed") return p;
    if (!isRetryable(p)) {
      blocked += 1;
      return p;
    }
    retried += 1;
    return {
      ...p,
      status: "pending" as const,
      failure: null,
      batch: "6:00 PM",
      due_at: dueAt("6:00 PM"),
    };
  });
  return { list: next, retried, blocked };
}

export function filterPayouts(
  list: PayoutRow[],
  tab: "all" | PayoutStatus,
  q: string,
) {
  const term = q.toLowerCase().trim();
  const searched = list.filter(
    (p) =>
      !term ||
      `${p.worker.name} ${p.upi_masked} ${p.utr ?? ""}`
        .toLowerCase()
        .includes(term),
  );
  return {
    rows: searched.filter((p) => tab === "all" || p.status === tab),
    counts: {
      all: searched.length,
      sent: searched.filter((p) => p.status === "sent").length,
      pending: searched.filter((p) => p.status === "pending").length,
      failed: searched.filter((p) => p.status === "failed").length,
    },
  };
}

/** Tiles: sent is the day total; pending and failed follow the live list. */
export function payoutKpis(list: PayoutRow[], retriedIds: ReadonlySet<string>) {
  const failed = list.filter((p) => p.status === "failed");
  const retried = list.filter(
    (p) => retriedIds.has(p.id) && p.status === "pending",
  );
  return {
    ...PAYOUT_BASE,
    pending_paise:
      PAYOUT_BASE.pending_paise +
      retried.reduce((a, p) => a + p.amount_paise, 0),
    pending_count: PAYOUT_BASE.pending_count + retried.length,
    failed_paise: failed.reduce((a, p) => a + p.amount_paise, 0),
    failed_count: failed.length,
  };
}

export function batchNote(b: PayoutBatch, failedNow: number): string {
  if (b.status === "failed_some")
    return failedNow > 0
      ? `${failedNow} failed, rest delivered`
      : "All delivered";
  return b.label;
}
