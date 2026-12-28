// Types for the customer "during and after the job" screens. They double as
// the Proposed API shapes for the later backend phase (see the PR body).
import type { Text2 } from '@/types';

export type JobStage =
  | 'on_the_way'
  | 'arrived'
  | 'in_progress'
  | 'awaiting_payment'
  | 'paid'
  | 'skipped';

export type JobWorker = {
  name: string;
  trade: string;
  rating: number | null;
  jobs_done: number;
  years_experience: number;
  verified: { aadhaar: boolean; police: boolean };
};

export type MaterialBillStatus = 'pending' | 'approved' | 'rejected';

export type MaterialBill = {
  id: string;
  status: MaterialBillStatus;
  items: { name: Text2; amount_paise: number }[];
  total_paise: number;
  /** Photo of the shop bill; null while the upload is not available. */
  photo_url: string | null;
  question_asked: boolean;
  /** Paid at cost, no markup. */
  markup_paise: 0;
};

export type ChecklistItem = {
  id: string;
  label: Text2;
  state: 'done' | 'current' | 'todo';
  done_at: string | null;
};

/** The worker called off and a substitute was arranged (or is being found). */
export type CallOff = {
  called_off_at: string;
  /** Searching until a substitute accepts. */
  state: 'searching' | 'arranged';
  substitute: {
    worker: JobWorker;
    arriving_at: string;
  } | null;
  events: { at: string; label: Text2 }[];
  /** The customer may skip today at no charge instead. */
  can_skip: boolean;
  guarantee: { applied: boolean; pays_regular_rate_only: boolean };
};

export type JobTracking = {
  booking_id: string;
  ref: string;
  title: Text2;
  scheduled_start: string;
  stage: JobStage;
  worker: JobWorker;
  /** Only while on the way. */
  eta: { minutes: number; distance_km: number; updated_at: string } | null;
  destination: string;
  gate: { code: string; note: Text2 };
  started_at: string | null;
  checklist: ChecklistItem[];
  material_bill: MaterialBill | null;
  fixed_price_paise: number;
  call_off: CallOff | null;
  server_now: string;
};

export type JobBill = {
  booking_id: string;
  finished_at: string;
  worker_name: string;
  lines: { label: Text2; amount_paise: number }[];
  material: { status: MaterialBillStatus; amount_paise: number } | null;
  tip_options_paise: number[];
  /** Labour plus approved material, without tip. */
  subtotal_paise: number;
};

export type UpiApp = 'phonepe' | 'gpay' | 'paytm' | 'bhim' | 'other';

export type PayMethod =
  | { type: 'upi_app'; app: UpiApp }
  | { type: 'upi_id'; vpa: string };

export type PayInput = { tip_paise: number; method: PayMethod };

export type Receipt = {
  booking_id: string;
  upi_ref: string;
  paid_at: string;
  amount_paise: number;
  tip_paise: number;
  job: Text2;
  worker_name: string;
  trade: string;
  rework_until: string;
  whatsapp_sent: boolean;
  invoice_url: string | null;
};

export type RatingInput = {
  stars: number;
  tags: string[];
  comment?: string;
  rebook: boolean;
  /** Asked when stars is 1 or 2. */
  problem?: string;
};

export type GatePassShare = { message: string };
