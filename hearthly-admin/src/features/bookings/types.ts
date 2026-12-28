/** Proposed API shapes for the bookings (follows API_CONTRACT_M4 10.3 AdminBookingRow) screens (dummy data only). Money is paise, times are ISO UTC. */

export type BookingStatus =
  | "requested"
  | "quote_pending"
  | "quote_received"
  | "finding_worker"
  | "unfilled"
  | "assigned"
  | "substitute_pending"
  | "canceled"
  | "on_the_way"
  | "arrived"
  | "in_progress"
  | "awaiting_payment"
  | "paid"
  | "completed"
  | "disputed"
  | "refunded";

export type CancelReason =
  "customer_request" | "duplicate" | "unserviceable" | "fraud" | "other";

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export type BookingTab =
  "all" | "finding" | "assigned" | "in_progress" | "done" | "canceled";
export type BookingFlag = "worker_late" | "bill_disputed";

/** Contract `AdminBookingRow` plus UI fields. */
export interface AdminBookingRow {
  id: string;
  ref: string;
  status: BookingStatus;
  flag: BookingFlag | null;
  category: { slug: string; name: string };
  customer: { id: string; name: string; phone: string };
  location: { society_name: string; tower: string; flat_no: string };
  slot_start: string;
  total_paise: number | null;
  /** True when the amount is a site-visit quote rather than a final price. */
  is_quote: boolean;
  worker: string | null;
  created_at: string;
}

export interface BookingList extends Paged<AdminBookingRow> {
  /** Count per tab for the current filters, ignoring the tab itself. */
  counts: Record<BookingTab, number>;
}

export interface BookingQuery {
  tab?: BookingTab;
  status?: BookingStatus | "";
  category?: string;
  society?: string;
  q?: string;
  /** today | tomorrow | last7 */
  range?: "" | "today" | "tomorrow" | "last7";
  page?: number;
  page_size?: number;
}

export interface TimelineEvent {
  at: string | null;
  label: string;
  detail: string;
  state: "done" | "current" | "upcoming";
}

export interface BookingDetail {
  id: string;
  ref: string;
  status: BookingStatus;
  flag: BookingFlag | null;
  category: { slug: string; name: string };
  title: string;
  slot_start: string;
  created_at: string;
  customer: {
    id: string;
    name: string;
    phone: string;
    address: string;
    bookings_count: number;
    since: string;
  };
  worker: {
    id: string;
    assignment_id: string;
    name: string;
    trade: string;
    rating: number | null;
    jobs: number;
    tier: string;
    police_verified: boolean;
    upi_masked: string;
    phone: string;
  } | null;
  events: TimelineEvent[];
  materials: {
    status: "waiting_customer" | "approved" | "disputed";
    shop: string;
    items: { name: string; price_paise: number }[];
    total_paise: number;
    note: string;
  } | null;
  payment: {
    job_paise: number;
    materials_paise: number;
    tip_paise: number;
    upi_reference: string | null;
    payout_status: "queued" | "sent" | "failed" | "none";
    platform_fee_pct: number;
    refunded_paise: number;
  };
  gate_code: { code: string; sent_at: string; channel: string } | null;
  cancellation: {
    reason_code: CancelReason;
    note: string | null;
    fee_paise: number;
    canceled_by: string;
    at: string;
  } | null;
  notes: { id: string; body: string; author: string; at: string }[];
  audit: { id: string; at: string; actor: string; action: string }[];
}

export interface ReassignCandidate {
  partner_id: string;
  name: string;
  trade: string;
  rating: number | null;
  distance_km: number;
  load_today: number;
  available: boolean;
}
