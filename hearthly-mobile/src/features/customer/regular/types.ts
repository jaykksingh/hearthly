// Regular help types. Also the proposal for the API phase (see PR body).
import type { Text2 } from '@/types';

export type RegularStatus = 'active' | 'paused' | 'ended';

export type RegularWorker = {
  id: string;
  name: string;
  rating: number | null;
  verified: boolean;
};

/** "07:00" 24 h, IST. */
export type RegularWindow = { start: string; end: string };

export type TodayState =
  | 'expected'
  | 'substitute_expected'
  | 'arrived'
  | 'done'
  | 'skipped'
  | 'paused'
  | 'no_visit';

export type MandateStatus = 'pending' | 'active' | 'paused' | 'failed' | 'canceled';

export type Mandate = {
  id: string;
  status: MandateStatus;
  cap_paise: number;
  /** YYYY-MM-DD (IST), null when paused or canceled. */
  next_debit_on: string | null;
  /** Masked, e.g. "ja***@okaxis". */
  upi_handle: string;
};

export type RegularHelp = {
  id: string;
  status: RegularStatus;
  category: { slug: string; name: Text2 };
  worker: RegularWorker;
  window: RegularWindow;
  days_label: Text2;
  paused_until: string | null;
  ends_on: string | null;
  today: {
    date: string;
    state: TodayState;
    substitute: { name: string } | null;
  };
  mandate: Mandate;
  rate_per_visit_paise: number;
};

export type CalendarStatus =
  | 'present'
  | 'substitute'
  | 'skipped'
  | 'paused'
  | 'scheduled'
  | 'none';

export type CalendarDay = {
  /** YYYY-MM-DD (IST). */
  date: string;
  status: CalendarStatus;
  is_today: boolean;
};

export type WorkerOption = RegularWorker & {
  is_current: boolean;
  note: Text2 | null;
};
