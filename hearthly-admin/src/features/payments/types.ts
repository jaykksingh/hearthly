/** Proposed API shapes for the payments, refunds and reconciliation screens (dummy data only). Money is paise, times are ISO UTC. */

import type { Paged } from "@/features/bookings/types";

export type PaymentMethod = "upi" | "autopay";
export type PaymentStatus =
  "paid" | "debited" | "awaiting" | "debit_failed" | "refunded";

export interface PaymentRow {
  id: string;
  booking_id: string;
  booking_ref: string;
  title: string;
  customer: { id: string; name: string; phone: string };
  method: PaymentMethod;
  amount_paise: number;
  tip_paise: number;
  status: PaymentStatus;
  paid_at: string | null;
}

export interface PaymentDetail extends PaymentRow {
  upi_reference: string | null;
  job_paise: number;
  materials_paise: number;
  platform_fee_paise: number;
  worker_payout_paise: number;
  refunded_paise: number;
  refunds: RefundRow[];
  events: { at: string; label: string }[];
}

export type RefundStatus = "pending_approval" | "approved" | "rejected";

export interface RefundRow {
  id: string;
  payment_id: string;
  booking_ref: string;
  title: string;
  customer_name: string;
  amount_paise: number;
  reason: string;
  status: RefundStatus;
  requested_by: { id: string; name: string };
  requested_at: string;
  decided_by: { id: string; name: string } | null;
  decided_at: string | null;
  decision_note: string | null;
}

export interface AutopayFailure {
  id: string;
  customer_name: string;
  amount_label: string;
  reason: string;
  action: "send_payment_link" | "ask_setup_again";
  notified_at: string | null;
}

export interface PaymentsOverview extends Paged<PaymentRow> {
  kpis: {
    upi_paise: number;
    upi_count: number;
    autopay_paise: number;
    autopay_debited: number;
    autopay_mandates: number;
    pending_paise: number;
    pending_count: number;
    refunds_waiting: number;
    refunds_waiting_paise: number;
  };
  refunds: RefundRow[];
  autopay_failures: AutopayFailure[];
}

export interface PaymentQuery {
  filter?: "" | "upi" | "autopay" | "pending";
  q?: string;
  page?: number;
  page_size?: number;
}

export interface ReconciliationRow {
  kind: "payment" | "refund" | "payout";
  reference: string;
  booking_ref: string;
  party: string;
  method: string;
  amount_paise: number;
  status: string;
  at: string;
}

export interface Reconciliation {
  date: string;
  rows: ReconciliationRow[];
}
