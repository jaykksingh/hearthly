/**
 * Types for the people and places admin screens: customers (ADM-CUS), workers
 * (ADM-WRK), field camps (ADM-CAMP) and societies (ADM-SOC). No contract exists
 * yet for these endpoints; they are listed under "Proposed API" in the PR.
 * Worker identity fields follow PartnerProfile in API_CONTRACT_M1/M2_M3.
 */
export type Trade =
  | "house_help"
  | "cook"
  | "electrician"
  | "plumber"
  | "carpenter"
  | "painter"
  | "mason"
  | "helper"
  | "party_helper";
export type CheckStatus = "not_started" | "pending" | "passed" | "failed";
export type StaffRole =
  "super_admin" | "ops" | "verification" | "finance" | "support";
interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

/* ---------------------------------- customers --------------------------------- */

export type CustomerRisk = "none" | "watching" | "gone_quiet";

export interface CustomerListItem {
  id: string;
  full_name: string;
  phone: string;
  society: string;
  flat: string;
  bookings_count: number;
  last_booking_at: string | null;
  /** Null when the household has no regular help. */
  regular_help: string | null;
  risk: CustomerRisk;
}

export interface CustomerSummary {
  total_households: number;
  with_regular_help: number;
  booked_this_week: number;
  off_app_risk: number;
}

export interface CustomerListResponse extends Paged<CustomerListItem> {
  summary: CustomerSummary;
}

export interface CustomerQuery {
  q?: string;
  society?: string;
  regular_help?: "" | "yes" | "no";
  risk?: "" | "at_risk";
  page?: number;
  page_size?: number;
}

export type CustomerBookingStatus = "in_progress" | "done" | "cancelled";

export interface CustomerBooking {
  id: string;
  ref: string;
  at: string;
  category: string;
  worker: string;
  amount: number;
  status: CustomerBookingStatus;
}

export interface CustomerAddress {
  label: string;
  line: string;
  note?: string;
}

export interface RegularHelp {
  trade: string;
  worker: string;
  schedule: string;
  rate: string;
  active: boolean;
  substitute?: string;
}

export interface StaffNote {
  id: string;
  body: string;
  author: string;
  created_at: string;
}

export interface CustomerDispute {
  id: string;
  title: string;
  status: "open" | "resolved";
  resolution?: string;
}

export interface CustomerDetail {
  id: string;
  full_name: string;
  phone: string;
  language: string;
  customer_since: string;
  stats: { bookings: number; spent: number; avg_rating_given: number | null };
  risk: { level: CustomerRisk; headline: string; detail: string };
  bookings: CustomerBooking[];
  bookings_total: number;
  addresses: CustomerAddress[];
  regular_help: RegularHelp[];
  payments: {
    autopay: string;
    last_payment: string | null;
    refunds: string;
    tips_given: number;
  };
  disputes: CustomerDispute[];
  notes: StaffNote[];
}

/* ---------------------------------- workers ---------------------------------- */

export type WorkerTier = "full" | "helper";
export type WorkerStatus =
  "active" | "waiting_verification" | "skill_test_due" | "suspended";
export type UpiStatus = "verified" | "not_added" | "payout_failed";
export type WorkerTab = "active" | "online" | "waiting" | "suspended";

export interface WorkerListItem {
  id: string;
  full_name: string;
  phone: string;
  trade: Trade;
  tier: WorkerTier;
  /** Null until the first rated job. */
  rating: number | null;
  jobs: number;
  last_active_at: string;
  online: boolean;
  police_status: CheckStatus;
  upi_status: UpiStatus;
  status: WorkerStatus;
}

export interface WorkerCounts {
  active: number;
  online: number;
  waiting: number;
  suspended: number;
}

export interface WorkerListResponse extends Paged<WorkerListItem> {
  counts: WorkerCounts;
}

export interface WorkerQuery {
  tab?: WorkerTab;
  q?: string;
  trade?: Trade | "";
  tier?: WorkerTier | "";
  radius_km?: number | "";
  language?: "" | "hi" | "en";
  page?: number;
  page_size?: number;
}

export interface ChecklistItem {
  label: string;
  status: CheckStatus | "due";
  detail: string;
}

export interface WorkerJob {
  id: string;
  at: string;
  title: string;
  customer: string;
  paid: string;
  rating: number | null;
  status: "on_the_way" | "paid" | "rework" | "cancelled";
}

export interface WorkerDocument {
  kind: "aadhaar" | "selfie" | "police" | "upi" | "skill" | "address";
  label: string;
  status: CheckStatus | "due";
  detail: string;
}

export interface WorkerDetail {
  id: string;
  full_name: string;
  phone: string;
  trade: Trade;
  languages: string[];
  joined_at: string;
  tier: WorkerTier;
  rating: number | null;
  jobs_total: number;
  status: WorkerStatus;
  suspended_reason?: string;
  online: boolean;
  kpis: {
    jobs_month: number;
    jobs_delta: number;
    earnings_month: number;
    tips_month: number;
    on_time_pct: number;
    calloffs: number;
    calloff_note: string;
  };
  checklist: ChecklistItem[];
  ratings: {
    count: number;
    buckets: { five: number; four: number; three: number; two_or_less: number };
    praise: string[];
    rework_note: string;
  };
  insurance: {
    covered: boolean;
    valid_until: string | null;
    policy_ref: string;
  };
  jobs: WorkerJob[];
  earnings: { month: string; jobs: number; amount: number; tips: number }[];
  documents: WorkerDocument[];
  availability: {
    weekly: { day: string; from: string | null; to: string | null }[];
    radius_km: number;
    home_area: string;
    note: string;
  };
  notes: StaffNote[];
}

export type BulkWorkerAction =
  "message" | "change_tier" | "camp_invite" | "suspend";

/* ------------------------------------ camps ----------------------------------- */

export type CampStatus =
  "open" | "filling_up" | "full" | "completed" | "cancelled";
export type RegistrationStatus =
  "confirmed" | "waiting" | "retest" | "checked_in" | "no_show";

export interface Camp {
  id: string;
  /** Local calendar date, YYYY-MM-DD (IST). */
  date: string;
  start_time: string;
  end_time: string;
  venue: string;
  area: string;
  capacity: number;
  booked: number;
  trades: Trade[];
  status: CampStatus;
}

export interface CampInput {
  date: string;
  start_time: string;
  end_time: string;
  venue: string;
  area: string;
  capacity: number;
  trades: Trade[];
}

export interface CampResult {
  outcome: "pass" | "fail";
  score: number | null;
  retest_date: string | null;
  note: string;
  draft: boolean;
}

export interface CampRegistration {
  id: string;
  camp_id: string;
  worker_name: string;
  phone: string;
  trade: Trade;
  slot: string;
  status: RegistrationStatus;
  tier: WorkerTier;
  result: CampResult | null;
}

export interface ResultInput {
  outcome: "pass" | "fail";
  score: number | null;
  retest_date?: string | null;
  note: string;
  draft?: boolean;
}

export interface AssistedSignupInput {
  full_name: string;
  phone: string;
  trade: Trade;
  experience_years: number;
  aadhaar_last4: string;
  upi_id: string;
  consent: boolean;
  slot: string;
}

/* ---------------------------------- societies --------------------------------- */

export type GateApproval = "gate_code" | "guard_calls" | "gate_app";
export type RwaStatus = "partnered" | "in_talks" | "not_contacted" | "declined";

export interface Society {
  id: string;
  name: string;
  sector: string;
  towers: number;
  flats: number;
  gate_approval: GateApproval;
  active_customers: number;
  /** Verified workers who live or work within reach of the society. */
  worker_coverage: number;
  rwa_status: RwaStatus;
  contact_name: string | null;
  contact_role: string | null;
  contact_phone: string | null;
  contact_pref: string | null;
  gate_rules: {
    entry: string;
    worker_id: string;
    tools: string;
    service_lift: string;
  };
  notes: { date: string; text: string }[];
}

export interface SocietyInput {
  name: string;
  sector: string;
  towers: number;
  flats: number;
  gate_approval: GateApproval;
  rwa_status: RwaStatus;
  contact_name: string;
  contact_role: string;
  contact_phone: string;
  contact_pref: string;
  gate_rules: Society["gate_rules"];
}

export interface SocietyQuery {
  q?: string;
  rwa_status?: RwaStatus | "";
  page?: number;
  page_size?: number;
}
