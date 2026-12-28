// Partner types for the static UI data in ./data.ts. Shapes follow the
// (future) API contract so wiring the backend later is a data swap.
import type { GateApproval, Text2 } from '@/types';

export type OfferStatus =
  | 'offered'
  | 'accepted'
  | 'declined'
  | 'expired'
  | 'taken'
  | 'withdrawn';

export type OfferKind = 'auto' | 'manual' | 'substitute';

export type JobLocation = {
  society_name: string | null;
  tower: string | null;
  area: string;
};

export type OfferItem = { name: Text2; qty: number; unit: string };

export type Offer = {
  id: string;
  status: OfferStatus;
  kind: OfferKind;
  round: number;
  server_now: string;
  offered_at: string;
  expires_at: string;
  seconds_left: number;
  trade: string;
  trade_label: Text2;
  title: Text2;
  payout_paise: number;
  distance_km: number | null;
  slot: { start: string; end: string; asap: boolean; days: number };
  location: JobLocation;
  items: OfferItem[];
  material_choice: 'customer_provides' | 'worker_buys_at_cost' | null;
  has_photos: boolean;
  has_voice: boolean;
  is_substitute: boolean;
  listen: { locale: 'hi'; key: 'partner_offer_intro' };
};

export type JobOutcome =
  | 'upcoming'
  | 'done'
  | 'canceled'
  | 'called_off'
  | 'replaced';

export type JobSummary = {
  assignment_id: string;
  booking_id: string;
  ref: string;
  status: string;
  outcome: JobOutcome;
  title: Text2;
  trade_label: Text2;
  payout_paise: number;
  slot: { start: string; end: string; asap: boolean };
  location: JobLocation;
};

export type JobMedia = {
  id: string;
  kind: 'photo' | 'voice';
  url: string;
  duration_s: number | null;
};

export type JobAddress = {
  society_name: string | null;
  tower: string | null;
  flat_no: string | null;
  house_no: string | null;
  street: string | null;
  area: string;
  city: string;
  pincode: string;
  landmark: string | null;
  lat: number | null;
  lng: number | null;
  gate_approval: GateApproval;
};

export type CallOffState = {
  state: 'none' | 'searching' | 'substitute_found';
  reason?: string;
  at?: string;
};

export type JobDetail = JobSummary & {
  customer: { first_name: string };
  /** Null once the assignment is no longer live (canceled or replaced). */
  address: JobAddress | null;
  items: OfferItem[];
  material_choice: string | null;
  notes: string | null;
  media: JobMedia[];
  gate: {
    code: string | null;
    code_expires_at: string | null;
    approval: GateApproval;
  };
  is_substitute: boolean;
  call_off: CallOffState;
  can: { call_off: boolean };
};

export type PartnerHome = {
  partner: {
    online: boolean;
    radius_km: number;
    trade: string | null;
    tier: 'helper' | 'trade';
    job_types: string[];
    approved: boolean;
  };
  today: { date: string; earnings_paise: number; jobs_count: number };
  offers: Offer[];
  next_job: JobSummary | null;
  availability_configured: boolean;
  location_needed: boolean;
  server_now: string;
};

export type CallOffReason =
  | 'sick'
  | 'family_emergency'
  | 'travel_problem'
  | 'other';

export type AvailabilityDay = { weekday: number; start: string; end: string };

export type Availability = {
  configured: boolean;
  days: AvailabilityDay[];
  radius_km: 3 | 5 | 8;
  job_types: string[];
  allowed_job_types: string[];
};

export type AvailabilityInput = {
  days: AvailabilityDay[];
  radius_km: number;
  job_types: string[];
};

export type JobsTab = 'upcoming' | 'done';

/** Static sample of what the review screen shows for each outcome. */
export type ReviewStatus = 'under_review' | 'approved' | 'not_approved';
