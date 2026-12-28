// Job execution types (PAR-JOB, PAR-SAF, PAR-SUP-02). Statuses follow the
// M5 states reserved in API_CONTRACT_M4.md section 4: assigned, on_the_way,
// arrived, in_progress, then done. They are listed in the PR under
// "Proposed API"; the screens use static data in ./data.ts for now.
import type { Text2 } from '@/types';

export type ExecStatus =
  | 'assigned'
  | 'on_the_way'
  | 'arrived'
  | 'in_progress'
  | 'done';

export type BillStatus = 'pending' | 'approved' | 'question';

export type BillLine = { name: string; amount_paise: number };

export type MaterialBill = {
  id: string;
  lines: BillLine[];
  total_paise: number;
  /** Local file URI of the shop bill photo. */
  receipt_photo: string | null;
  status: BillStatus;
  /** Set when the customer asked a question (`status = question`). */
  customer_note: string | null;
  /** ms since epoch the bill was sent. */
  submitted_at: number;
};

/** A bill as passed between screens in route params (serialisable). */
export type SentBill = {
  id: string;
  lines: BillLine[];
  receipt_uri: string;
  sent_at: number;
};

export type ChecklistItem = { id: string; label: Text2; done: boolean };

export type PaymentSummary = {
  /** pending: "customer is paying by UPI"; received: money is in. */
  state: 'pending' | 'received';
  work_paise: number;
  material_paise: number;
  tip_paise: number;
  total_paise: number;
};

export type CustomerRatingInput = { stars: number; tags: string[] };

export type SosKind = 'team' | 'family_share';

export type SosInput = {
  assignment_id?: string;
  kind: SosKind;
  lat: number | null;
  lng: number | null;
};

export type SosAlert = {
  id: string;
  ref: string;
  state: 'sent';
  sent_at: string;
};

/** The job shown through every execution screen. */
export type ExecJob = {
  assignment_id: string;
  title: Text2;
  customer: Text2;
  customer_call_number: string;
  society: string;
  tower: string;
  flat: string;
  area: string;
  city: string;
  lat: number;
  lng: number;
  gate_code: string;
  payout_paise: number;
  items: { name: Text2; qty: number }[];
  /** Minutes from entering "on the way" until the slot starts. */
  slot_in_min: number;
};
