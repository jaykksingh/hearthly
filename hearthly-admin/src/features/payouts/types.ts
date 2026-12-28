/** Proposed API shapes for the payouts screens (dummy data only). Money is paise, times are ISO UTC. */

import type { Paged } from "@/features/bookings/types";

export type PayoutStatus = "sent" | "pending" | "failed";
export type PayoutFailure = "upi_inactive" | "name_mismatch" | "bank_limit";

export interface PayoutRow {
  id: string;
  worker: { id: string; name: string };
  upi_masked: string;
  jobs: number;
  amount_paise: number;
  utr: string | null;
  status: PayoutStatus;
  batch: string;
  /** Pending payouts show when they are due. */
  due_at: string | null;
  failure: PayoutFailure | null;
}

export interface PayoutBatch {
  id: string;
  scheduled_at: string;
  label: string;
  payouts: number;
  amount_paise: number | null;
  status: "sent" | "failed_some" | "scheduled";
  failed: number;
}

export interface PayoutsOverview extends Paged<PayoutRow> {
  as_of: string;
  kpis: {
    sent_paise: number;
    sent_count: number;
    pending_paise: number;
    pending_count: number;
    next_batch_at: string | null;
    failed_paise: number;
    failed_count: number;
    tips_paise: number;
  };
  batches: PayoutBatch[];
  /** All failed payouts (not paged), for the action panel. */
  failed: PayoutRow[];
  counts: Record<"all" | PayoutStatus, number>;
}
