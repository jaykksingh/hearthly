// Shapes for the earnings and payout screens (PAR-ERN). Money is integer
// paise, times are ISO 8601. Listed as "Proposed API" in the PR.
import type { Text2 } from '@/types';

export type PayStatus = 'sent' | 'scheduled' | 'failed';

/** One completed job and what the partner earned from it. */
export type EarningLine = {
  id: string;
  title: Text2;
  /** When the job was completed. */
  at: string;
  /** Partner earnings including tip, excluding material refund. */
  amount_paise: number;
  /** Material reimbursed at cost, shown apart from earnings (PAR-ERN-03). */
  material_refund_paise: number;
  status: PayStatus;
  paid_at: string | null;
  /** When a `scheduled` payout is due. */
  due_by: string | null;
};

export type EarningsSummary = {
  /** Masked destination, e.g. "ramesh•••@okhdfc". */
  upi_masked: string | null;
  /** Lines for the current month, newest first. */
  lines: EarningLine[];
  accident_cover_active: boolean;
  eshram: 'none' | 'requested';
};

export type PayoutStatus = 'sent' | 'pending' | 'failed';

export type Payout = {
  id: string;
  amount_paise: number;
  status: PayoutStatus;
  at: string;
  /** Bank reference number. */
  utr: string;
  failure_reason: Text2 | null;
};

export type PayoutHistory = {
  upi_masked: string | null;
  items: Payout[];
};
