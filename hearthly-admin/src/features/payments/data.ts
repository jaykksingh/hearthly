import { DEMO_DAY_START, DEMO_NOW, HOUR, MIN, iso } from "@/features/ops/demo";
import type {
  AutopayFailure,
  PaymentDetail,
  PaymentMethod,
  PaymentRow,
  PaymentStatus,
  RefundRow,
} from "./types";

const CUSTOMERS = [
  "Anita Sharma",
  "Rahul Verma",
  "Neha Gupta",
  "Vikram Singh",
  "Meera Joshi",
  "Sanjay Mehta",
  "Karan Malhotra",
  "Priya Nair",
  "Ishita Kapoor",
  "Arjun Bansal",
  "Kavita Arora",
  "Manish Saxena",
];
const phoneOf = (i: number) =>
  `+9198${String(10000000 + ((i * 7919) % 89999999)).padStart(8, "0")}`;

/* ---------- Payments ---------- */

export interface MPayment {
  num: number;
  title: string;
  cust: number;
  method: PaymentMethod;
  amount: number;
  tip: number;
  status: PaymentStatus;
  minsAgo: number;
  refunded: number;
}

const BOARD: [
  number,
  string,
  number,
  PaymentMethod,
  number,
  number,
  PaymentStatus,
][] = [
  [48213, "Ceiling fan fitting", 0, "upi", 249, 30, "paid"],
  [48190, "Cook, daily 7–9 AM", 1, "autopay", 360, 0, "debited"],
  [48244, "Tap leak", 2, "upi", 149, 0, "awaiting"],
  [48102, "Mason, 1 day", 3, "upi", 2350, 100, "paid"],
  [48177, "House help, daily", 4, "autopay", 280, 0, "debit_failed"],
  [48251, "Switch change", 5, "upi", 199, 20, "paid"],
  [48101, "Switch change", 0, "upi", 199, 0, "paid"],
  [47998, "Painter site visit", 3, "upi", 1098, 0, "paid"],
  [48061, "Tap leak", 2, "upi", 450, 0, "paid"],
];
const TITLES = [
  "Fan regulator",
  "Cook, daily",
  "Tap leak",
  "House help, daily",
  "Wall drilling",
  "Geyser check",
  "Switch change",
  "Door lock repair",
  "Party helper, 4 hours",
];

export function seedPayments(): MPayment[] {
  const out: MPayment[] = BOARD.map(
    ([num, title, cust, method, amount, tip, status], i) => ({
      num,
      title,
      cust,
      method,
      amount,
      tip,
      status,
      minsAgo: 8 + i * 17,
      refunded: 0,
    }),
  );
  for (let k = 0; k < 48; k++) {
    const method: PaymentMethod = k % 4 === 1 ? "autopay" : "upi";
    out.push({
      num: 48170 - k * 3,
      title: TITLES[k % TITLES.length],
      cust: (k * 5 + 2) % CUSTOMERS.length,
      method,
      amount: [149, 199, 249, 280, 360, 540, 900, 1250][k % 8],
      tip: k % 5 === 0 ? 20 : 0,
      status:
        k % 13 === 7 ? "awaiting" : method === "autopay" ? "debited" : "paid",
      minsAgo: 170 + k * 9,
      refunded: 0,
    });
  }
  return out;
}

export const payRow = (p: MPayment): PaymentRow => ({
  id: `pay-${p.num}`,
  booking_id: `bk-${p.num}`,
  booking_ref: `BK-${p.num}`,
  title: p.title,
  customer: {
    id: `cu-${p.cust}`,
    name: CUSTOMERS[p.cust],
    phone: phoneOf(p.cust),
  },
  method: p.method,
  amount_paise: p.amount * 100,
  tip_paise: p.tip * 100,
  status: p.refunded >= p.amount * 100 ? "refunded" : p.status,
  paid_at:
    p.status === "awaiting" || p.status === "debit_failed"
      ? null
      : iso(DEMO_DAY_START + 12 * HOUR - p.minsAgo * MIN),
});

/* ---------- Refunds ---------- */

export const OTHER = {
  id: "00000000-0000-4000-8000-0000000000bb",
  name: "Arjun Mehta (finance)",
};

export function seedRefunds(): RefundRow[] {
  const t = DEMO_NOW;
  const mk = (
    n: number,
    num: number,
    title: string,
    cust: string,
    paise: number,
    reason: string,
    ago: number,
  ): RefundRow => ({
    id: `rf-seed-${n}`,
    payment_id: `pay-${num}`,
    booking_ref: `BK-${num}`,
    title,
    customer_name: cust,
    amount_paise: paise,
    reason,
    status: "pending_approval",
    requested_by: OTHER,
    requested_at: iso(t - ago * MIN),
    decided_by: null,
    decided_at: null,
    decision_note: null,
  });
  return [
    mk(
      1,
      48101,
      "Switch change",
      "Anita Sharma",
      19900,
      "Work redone within the 7-day rework guarantee, fee waived",
      55,
    ),
    mk(
      2,
      47998,
      "Painter site visit",
      "Vikram Singh",
      109800,
      "Worker did not arrive, customer charged twice",
      140,
    ),
    mk(
      3,
      48061,
      "Tap leak",
      "Neha Gupta",
      15000,
      "Customer asks for a part of the bill back",
      200,
    ),
  ];
}

/* ---------- AutoPay failures ---------- */

export function seedAutopay(): AutopayFailure[] {
  return [
    {
      id: "ap-1",
      customer_name: "Meera Joshi",
      amount_label: "₹280 a day",
      reason: "Insufficient balance · tried 3 times",
      action: "send_payment_link",
      notified_at: null,
    },
    {
      id: "ap-2",
      customer_name: "Karan Malhotra",
      amount_label: "₹10,800 a month",
      reason: "Mandate expired",
      action: "ask_setup_again",
      notified_at: null,
    },
    {
      id: "ap-3",
      customer_name: "Priya Nair",
      amount_label: "₹360 a day",
      reason: "Customer canceled the mandate in the bank app",
      action: "ask_setup_again",
      notified_at: null,
    },
  ];
}

export const PAYMENTS: MPayment[] = seedPayments();
export const PAYMENT_ROWS: PaymentRow[] = PAYMENTS.map(payRow);

/** Headline numbers for the day; the refunds tile is derived from the live queue. */
export const PAYMENT_KPIS = {
  upi_paise: 24185000,
  upi_count: 238,
  autopay_paise: 5840000,
  autopay_debited: 21,
  autopay_mandates: 24,
  pending_paise: 1765000,
  pending_count: 19,
};

/** Detail for one payment, with refunds from the current queue. */
export function paymentDetailOf(
  id: string,
  refunds: RefundRow[],
): PaymentDetail | null {
  const p = PAYMENTS.find((x) => `pay-${x.num}` === id);
  if (!p) return null;
  const row = payRow(p);
  const materials = p.num % 5 === 0 ? 35000 : 0;
  const job = row.amount_paise - materials;
  const refs = refunds.filter((r) => r.payment_id === id);
  const refunded = refs
    .filter((r) => r.status === "approved")
    .reduce((a, r) => a + r.amount_paise, 0);
  const fee = Math.round(job * 0.15);
  return {
    ...row,
    status: refunded >= row.amount_paise ? "refunded" : row.status,
    upi_reference: row.paid_at
      ? `6304${String(18227100 + p.num).padStart(8, "0")}`
      : null,
    job_paise: job,
    materials_paise: materials,
    platform_fee_paise: fee,
    worker_payout_paise: job - fee + materials + row.tip_paise,
    refunded_paise: refunded,
    refunds: refs,
    events: [
      {
        at: iso(DEMO_DAY_START + 9 * HOUR),
        label: "Job done, payment requested",
      },
      ...(row.paid_at
        ? [
            {
              at: row.paid_at,
              label:
                p.method === "autopay"
                  ? "AutoPay mandate debited"
                  : "Customer paid by UPI",
            },
          ]
        : [
            {
              at: iso(DEMO_DAY_START + 10 * HOUR),
              label:
                p.status === "debit_failed"
                  ? "AutoPay debit failed"
                  : "Awaiting customer payment",
            },
          ]),
      ...refs.map((r) => ({
        at: r.requested_at,
        label: `Refund of ₹${r.amount_paise / 100} requested`,
      })),
    ],
  };
}
