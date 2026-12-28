// Support types. Also the proposal for the API phase (see PR body).
import type { Text2 } from '@/types';

export type ProblemCategory =
  | 'work_quality'
  | 'damage'
  | 'overcharged'
  | 'behavior'
  | 'other';
export type ProblemResolution = 'rework' | 'refund';
export type TicketStatus = 'open' | 'in_progress' | 'resolved';

export type TicketMessage = {
  id: string;
  from: 'you' | 'support';
  body: string;
  /** ISO time. */
  at: string;
};

export type Ticket = {
  id: string;
  ref: string;
  booking_id: string | null;
  /** Booking context, e.g. "Cook · Sunita Devi". */
  booking_label: string | null;
  category: ProblemCategory;
  resolution: ProblemResolution | null;
  status: TicketStatus;
  created_at: string;
  messages: TicketMessage[];
};

export type ReportProblemInput = {
  booking_id: string | null;
  category: ProblemCategory;
  description: string;
  resolution: ProblemResolution | null;
  media_ids: string[];
};

export type FaqItem = { id: string; q: Text2; a: Text2 };
export type FaqTopic = { id: string; title: Text2; items: FaqItem[] };
