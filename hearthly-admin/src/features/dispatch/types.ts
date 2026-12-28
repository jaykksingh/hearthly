import type { Bilingual } from "@/types";

export type I18n = Bilingual;

export type BookingMode = "fixed" | "by_time" | "crew_day" | "quote" | "pack";
export type BookingStatus =
  | "requested"
  | "quote_pending"
  | "quote_received"
  | "finding_worker"
  | "unfilled"
  | "assigned"
  | "substitute_pending"
  | "canceled"
  // reserved for M5 and later
  | "on_the_way"
  | "arrived"
  | "in_progress"
  | "awaiting_payment"
  | "paid"
  | "completed"
  | "disputed"
  | "refunded";

export type QueueSeverity = "urgent" | "late" | "unfilled";
export type QueueReason =
  | "unfilled"
  | "substitute_pending"
  | "late_calloff"
  | "crew_partial"
  | "late_worker";

export interface BookingLocation {
  society_name: string | null;
  tower: string | null;
  flat_no: string | null;
}

export interface QueueItem {
  booking_id: string;
  ref: string;
  severity: QueueSeverity;
  reason: QueueReason;
  title: I18n;
  detail: string;
  category: { slug: string; name: I18n };
  location: BookingLocation;
  slot_start: string | null;
  /** Negative when the slot has passed. */
  starts_in_minutes: number | null;
  age_minutes: number;
  missing: { trade: string; count: number }[];
  offers_sent: number;
  rounds: number;
  status: BookingStatus;
}

export type CandidateTier = "skilled" | "standard" | "helper";
export type CandidateFlag =
  "known_substitute" | "outside_partner_radius" | "busy_nearby";
export type IneligibleReason =
  | "offline"
  | "unavailable"
  | "overlap"
  | "outside_radius"
  | "not_approved"
  | "police_expired"
  | "helper_only"
  | "already_contacted"
  | "no_location";

export interface Candidate {
  rank: number;
  partner_id: string;
  name: string;
  phone: string;
  trade: string;
  tier: CandidateTier;
  distance_km: number | null;
  rating: number | null;
  rating_is_placeholder: boolean;
  load_today: number;
  /** 0..1 */
  score: number;
  offer_state: "none" | "offered" | "declined" | "expired";
  flags: CandidateFlag[];
}

export interface IneligibleCandidate {
  partner_id: string;
  name: string;
  reasons: IneligibleReason[];
}

export interface CandidateList {
  items: Candidate[];
  trade: string;
  radius_km: number;
  radius_widened: boolean;
  ineligible?: IneligibleCandidate[];
}

export interface DispatchAddress {
  kind: "flat" | "house";
  label?: string;
  society_name?: string;
  tower?: string;
  flat_no?: string;
  house_no?: string;
  street?: string;
  area: string;
  city: string;
  pincode: string;
  landmark?: string;
  gate_approval: "gate_app" | "call_me" | "guard_desk" | "no_gate";
}

export interface BookingPrice {
  line_items: {
    service_id: string | null;
    name: I18n;
    qty: number;
    unit: "item" | "hour" | "day" | "visit" | "pack";
    unit_price_paise: number;
    amount_paise: number;
    included_in_pack?: boolean;
  }[];
  subtotal_paise: number | null;
  surge: { pct: number; label: I18n } | null;
  convenience_fee_paise: number;
  site_visit_fee_paise: number;
  site_visit_credit_paise: number;
  total_paise: number | null;
  currency: "INR";
  priced_at: string | null;
}

export interface CookPreferences {
  vegetarian_kitchen?: boolean;
  female_cook?: boolean;
  no_onion_garlic?: boolean;
  cuisine?: "north_indian" | "south_indian" | "mixed";
}

export interface SubstituteRule {
  applies: boolean;
  late: boolean;
  phase: 1 | 2 | null;
  phase1_minutes: number;
  phase_ends_at: string | null;
  widen_radius_km: number;
  escalate_at: string | null;
  text: I18n;
}

export interface DispatchActions {
  assign: boolean;
  offer: boolean;
  offer_top: boolean;
  widen_radius: boolean;
  cancel: boolean;
  retry: boolean;
}

export interface DispatchPanel {
  booking: {
    id: string;
    ref: string;
    status: BookingStatus;
    mode: BookingMode;
    category: { slug: string; name: I18n };
    title: I18n;
    slot: { asap: boolean; start: string | null; end: string | null };
    radius_km: number;
    address: DispatchAddress;
    customer: { id: string; name: string | null; phone: string };
    price: BookingPrice;
    material_choice: string | null;
    notes: string | null;
    preferences: CookPreferences | null;
    media: { id: string; kind: string; url: string }[];
    created_at: string;
  };
  positions: {
    trade: string;
    label: I18n;
    needed: number;
    filled: number;
    payout_paise: number;
  }[];
  assignments: {
    id: string;
    partner_id: string;
    name: string;
    phone: string;
    trade: string;
    status: string;
    is_substitute: boolean;
    assigned_via: string;
    gate_code: string | null;
  }[];
  offers: {
    id: string;
    partner_id: string;
    name: string;
    trade: string;
    kind: string;
    round: number;
    status: string;
    offered_at: string;
    expires_at: string;
    responded_at: string | null;
    distance_km: number | null;
  }[];
  matching: {
    current_round: number;
    started_at: string | null;
    escalate_at: string | null;
    unfilled_at: string | null;
    live_offers: number;
    max_rounds: number;
  };
  substitute_rule: SubstituteRule;
  actions: DispatchActions;
  log: { at: string; actor: string; action: string; note: string | null }[];
  server_now: string;
}

export type CallOutcome =
  "reached" | "no_answer" | "rescheduled" | "cancel_requested";
export type CancelReason =
  "customer_request" | "duplicate" | "unserviceable" | "fraud" | "other";

export type QuoteStatus =
  | "requested"
  | "visit_scheduled"
  | "quoted"
  | "accepted"
  | "declined"
  | "expired"
  | "canceled";

export interface QuoteRequestRow {
  booking_id: string;
  ref: string;
  status: QuoteStatus;
  scope: "one_wall" | "one_room" | "full_flat_2bhk" | "other";
  customer: { name: string | null; phone: string };
  location: BookingLocation;
  preferred_visit_days: string[];
  site_visit_at: string | null;
  quoted_price_paise: number | null;
  created_at: string;
}
