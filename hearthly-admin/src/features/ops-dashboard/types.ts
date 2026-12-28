/** Proposed API shapes for the ops dashboard screens (dummy data only). Money is paise, times are ISO UTC. */

export interface OpsKpis {
  fill_rate_pct: number;
  fill_target_pct: number;
  median_assign_min: number;
  assign_target_min: number;
  no_shows: number;
  no_shows_covered: number;
  no_shows_searching: number;
  workers_online: number;
  workers_verified: number;
  bookings_today: number;
  bookings_filled: number;
}

export type NeedsActionSeverity = "urgent" | "late" | "review";
export type NeedsActionKind =
  "no_show" | "worker_late" | "bill_disputed" | "verification_queue";

export interface NeedsActionItem {
  id: string;
  severity: NeedsActionSeverity;
  kind: NeedsActionKind;
  title: string;
  detail: string;
  booking_id: string | null;
  /** Only for `worker_late`: the phone ops dials. */
  worker_phone: string | null;
}

export interface CoverageSociety {
  society_id: string;
  name: string;
  area: string;
  workers_free: number;
  jobs_in_progress: number;
  unfilled: number;
}

export interface CategoryRow {
  slug: string;
  name: string;
  booked: number;
  filled: number;
  median_assign_min: number | null;
  no_shows: number;
}

export interface OffAppHousehold {
  customer_id: string;
  name: string;
  society: string;
  bookings: number;
  last_booking_at: string;
  days_quiet: number;
  usual_worker: string | null;
}

export type SosStatus = "open" | "acknowledged" | "resolved";

export interface SosAlert {
  id: string;
  status: SosStatus;
  raised_at: string;
  partner: { id: string; name: string; trade: string; phone: string };
  booking_id: string | null;
  booking_ref: string | null;
  location: string;
  message: string;
  acknowledged_by: string | null;
  acknowledged_at: string | null;
  resolved_note: string | null;
}

export interface OpsDashboard {
  updated_at: string;
  area: string;
  kpis: OpsKpis;
  sos: SosAlert[];
  needs_action: NeedsActionItem[];
  coverage: CoverageSociety[];
  categories: CategoryRow[];
  off_app: { count: number; households: OffAppHousehold[] };
}
