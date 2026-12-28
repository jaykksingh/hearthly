// M4 booking types (hearthly-docs/docs/API_CONTRACT_M4.md section 10).
// Shared with the partner screens: import from '@/types'.
import type { BookingMode, GateApproval, Text2 } from './index';

export type BookingStatus =
  | 'requested'
  | 'quote_pending'
  | 'quote_received'
  | 'finding_worker'
  | 'unfilled'
  | 'assigned'
  | 'substitute_pending'
  | 'canceled'
  // Reserved (M5 and later); the client treats them as "in progress".
  | 'on_the_way'
  | 'arrived'
  | 'in_progress'
  | 'awaiting_payment'
  | 'paid'
  | 'completed'
  | 'disputed'
  | 'refunded';

export type MaterialChoice = 'customer_provides' | 'worker_buys_at_cost';

export type BookingPriceLine = {
  service_id: string | null;
  name: Text2;
  qty: number;
  unit: 'item' | 'hour' | 'day' | 'visit' | 'pack';
  unit_price_paise: number;
  amount_paise: number;
  included_in_pack?: boolean;
};

export type BookingPrice = {
  line_items: BookingPriceLine[];
  subtotal_paise: number | null;
  surge: { pct: number; label: Text2 } | null;
  convenience_fee_paise: number;
  site_visit_fee_paise: number;
  site_visit_credit_paise: number;
  total_paise: number | null;
  currency: 'INR';
  priced_at: string | null;
};

export type CookPreferences = {
  vegetarian_kitchen?: boolean;
  female_cook?: boolean;
  no_onion_garlic?: boolean;
  cuisine?: 'north_indian' | 'south_indian' | 'mixed';
};

export type MatchingState = {
  status: BookingStatus;
  phase: 'searching' | 'substitute' | 'escalated';
  round: number;
  offers_out: number;
  started_at: string | null;
  escalate_at: string | null;
  ops_still_trying: boolean;
  auto_cancel_at: string | null;
  server_now: string;
};

export type CancelPolicy = {
  free: boolean;
  fee_paise: number;
  fee_label: 'free' | '[FEE]';
  reasons: { code: string; label: Text2 }[];
  message: Text2;
};

export type CustomerQuote = {
  status:
    | 'requested'
    | 'visit_scheduled'
    | 'quoted'
    | 'accepted'
    | 'declined'
    | 'expired'
    | 'canceled';
  scope: string;
  approx_sq_ft: number | null;
  needs_putty: boolean;
  paint_buyer: 'customer' | 'painter_at_cost' | null;
  preferred_visit_days: string[];
  site_visit_at: string | null;
  site_visit_fee_paise: number;
  site_visit_fee_status: 'due' | 'credited' | 'waived';
  quoted_price_paise: number | null;
  valid_until: string | null;
  earliest_start_date: string | null;
  note: Text2 | null;
  final_total_preview_paise: number | null;
};

export type BookingSummary = {
  id: string;
  ref: string;
  mode: BookingMode;
  status: BookingStatus;
  status_label: Text2;
  category: { slug: string; name: Text2; icon: string };
  title: Text2;
  schedule: { asap: boolean; start: string; end: string } | null;
  total_paise: number | null;
  worker: { name: string; trade: string } | null;
  positions: { needed: number; filled: number };
  created_at: string;
};

export type BookingMedia = {
  id: string;
  kind: 'photo' | 'voice';
  url: string;
  duration_s: number | null;
};

export type Booking = BookingSummary & {
  address: {
    label: string;
    society_name: string | null;
    tower: string | null;
    flat_no: string | null;
    house_no: string | null;
    area: string;
    city: string;
    gate_approval: GateApproval;
  };
  price: BookingPrice;
  material_choice: MaterialChoice | null;
  notes: string | null;
  preferences: CookPreferences | null;
  crew: {
    skilled: number;
    helpers: number;
    days: number;
    skilled_day_rate_paise: number;
    helper_day_rate_paise: number;
  } | null;
  crew_progress:
    | { trade: string; label: Text2; needed: number; filled: number }[]
    | null;
  pack: { slug: string; name: Text2 } | null;
  media: BookingMedia[];
  assignments: {
    id: string;
    status: string;
    is_substitute: boolean;
    worker: { name: string; trade: string; rating: number | null };
  }[];
  gate: {
    approval: GateApproval;
    code: string | null;
    code_expires_at: string | null;
    note: Text2;
  };
  matching: MatchingState | null;
  quote: CustomerQuote | null;
  cancellation: {
    by: 'customer' | 'admin' | 'system';
    reason_code: string;
    fee_paise: number;
    fee_status: 'none' | 'due' | 'waived';
    canceled_at: string;
  } | null;
  cancel_policy: CancelPolicy | null;
  can: {
    cancel: boolean;
    reschedule: boolean;
    retry: boolean;
    accept_quote: boolean;
  };
  rework_guarantee: { until: string | null; state: 'n/a' | 'active' | 'expired' };
  timeline: { status: BookingStatus; at: string; label: Text2 }[];
  updated_at: string;
};

// ---- Slots, preview, create ----------------------------------------------

export type SlotPeriod = 'morning' | 'afternoon' | 'evening';

export type Slot = {
  start: string;
  label: string;
  period: SlotPeriod;
  available: boolean;
  reason?: 'past' | 'too_soon' | 'full';
  busy: boolean;
};

export type SlotDay = {
  date: string;
  available: boolean;
  remaining?: number;
  slots: Slot[];
};

export type SlotsResponse = {
  timezone: 'Asia/Kolkata';
  server_now: string;
  asap: {
    available: boolean;
    eta_minutes: number;
    reason?: 'outside_hours' | 'full';
  };
  busy_hint: Text2 | null;
  days: SlotDay[];
};

export type SlotsQuery = {
  category_slug?: string;
  mode: BookingMode;
  from?: string;
  days?: number;
  duration_hours?: number;
  pack_slug?: string;
};

export type Schedule = { type: 'asap' } | { type: 'slot'; start: string };

export type Frequency = 'once' | 'daily' | 'weekdays' | 'pick_days';

export type QuoteScope = 'one_wall' | 'one_room' | 'full_flat_2bhk' | 'other';

export type CreateBooking = {
  mode: BookingMode;
  address_id: string;
  category_slug?: string;
  schedule?: Schedule;
  material?: MaterialChoice;
  notes?: string;
  media_ids?: string[];
  expected_total_paise?: number;
  items?: { service_id: string; qty: number }[];
  service_id?: string;
  hours?: number;
  frequency?: Frequency;
  pick_days?: number[];
  preferences?: CookPreferences;
  crew?: { skilled: number; helpers: number; days: number };
  pack_slug?: string;
  quote?: {
    scope: QuoteScope;
    description?: string;
    approx_sq_ft?: number;
    needs_putty?: boolean;
    paint_buyer?: 'customer' | 'painter_at_cost';
    preferred_visit_days: string[];
  };
};

export type BookingPreview = {
  schedule: { asap: boolean; start: string | null; end: string | null };
  price: BookingPrice;
  gate: { approval: GateApproval; note: Text2 };
  payment: { timing: 'after_job'; charged_now_paise: 0 };
  cancellation: { free_until: 'assignment'; fee_after_assignment_paise: number };
  recurring_estimate: {
    frequency: string;
    visits_per_month: number;
    monthly_estimate_paise: number;
    autopay_required: boolean;
  } | null;
  pack: { remaining: number } | null;
  warnings: {
    code: 'NO_COORDINATES' | 'SURGE_APPLIES' | 'BUSY_HOUR';
    message: Text2;
  }[];
};

export type BookingTab = 'upcoming' | 'regular' | 'past';

export type Paged<T> = {
  items: T[];
  total: number;
  page: number;
  page_size: number;
};

export type MediaKind = 'photo' | 'voice';

export type MediaUploadSlot = {
  id: string;
  path: string;
  signed_url: string;
  token: string;
};
