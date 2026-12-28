/** Types from docs/API_CONTRACT_M1.md (admin side). */
import type { Profile, StaffRole } from "@/types";

export type { StaffRole };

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

export type PartnerStatus =
  "draft" | "under_review" | "approved" | "not_approved";
export type CheckStatus = "not_started" | "pending" | "passed" | "failed";
export type QueueStatus =
  | "new"
  | "police_pending"
  | "name_mismatch"
  | "skill_test_due"
  | "ready_to_approve";

/**
 * POST /admin/auth/sign-in as the browser sees it: the /bff route keeps the session in
 * httpOnly cookies and removes it from the body.
 */
export interface SignInResult {
  mfa: { enrolled: boolean };
  staff_role: StaffRole;
  landing: string;
}

export interface MfaStatus {
  enrolled: boolean;
}

export interface MfaEnrolment {
  factor_id: string;
  /** SVG data URI (empty in mock mode). */
  qr_code: string;
  secret: string;
  expires_at: string;
}

/** POST /admin/auth/mfa/verify as the browser sees it (session kept in cookies). */
export interface MfaVerifyResult {
  staff_role: StaffRole;
  landing: string;
}

export type AdminArea =
  | "dashboard"
  | "dispatch"
  | "bookings"
  | "customers"
  | "workers"
  | "verification"
  | "field-camps"
  | "disputes"
  | "rate-cards"
  | "societies"
  | "payouts"
  | "payments"
  | "reports"
  | "broadcast"
  | "staff"
  | "settings"
  | "audit-log";

export type DocumentKind =
  "aadhaar" | "selfie" | "upi" | "police_form" | "other";

export interface StaffMember {
  user_id: string;
  full_name: string | null;
  email: string | null;
  staff_role: StaffRole;
  mfa_enrolled: boolean;
  created_at: string;
  /** The two-step deadline (YYYY-MM-DD) for someone without two-step, else null. */
  mfa_required_by?: string | null;
}

/** GET/PUT /admin/staff/two-step-policy (ADM-STF-04). */
export interface TwoStepPolicy {
  /** YYYY-MM-DD (IST), or null when no deadline is set. */
  required_by: string | null;
  updated_at: string | null;
  updated_by: string | null;
  updated_by_name: string | null;
}

/** GET /admin/staff/invites item (ADM-STF-02). Expired invites stay listed until replaced. */
export interface StaffInvite {
  id: string;
  email: string;
  staff_role: StaffRole;
  invited_by: string | null;
  invited_by_name: string | null;
  created_at: string;
  expires_at: string;
  /** Only on the list. */
  expired?: boolean;
}

/** POST /admin/auth/invite/lookup: what the invite page shows before the form. */
export interface InviteLookup {
  email: string;
  staff_role: StaffRole;
  expires_at: string;
  invited_by_name: string | null;
}

/** GET /admin/audit-logs item (ADM-AUD-01). */
export interface AuditLogItem {
  id: string;
  created_at: string;
  actor_id: string | null;
  actor_name: string | null;
  actor_email: string | null;
  action: string;
  target_type: string | null;
  target_id: string | null;
  /** For user targets: the person's name or email. */
  target_name: string | null;
  metadata: Record<string, unknown>;
  ip: string | null;
}

/** GET /admin/audit-logs filters. Times are ISO-8601; `to` is exclusive. */
export interface AuditLogQuery {
  actor_id?: string;
  action?: string;
  target_type?: string;
  from?: string;
  to?: string;
  page?: number;
  page_size?: number;
}

export interface AdminMe {
  profile: Profile;
  staff_role: StaffRole;
  landing: string;
  /** Route groups the caller may use; falls back to the contract matrix when absent. */
  access?: AdminArea[];
  /** When this session started and when the 12-hour limit ends it (configured hours). */
  session?: AdminSessionWindow;
}

export interface AdminSessionWindow {
  started_at: string;
  ends_at: string;
  max_hours: number;
}

export interface PartnerProfile {
  user_id: string;
  trade: Trade;
  experience_years: number;
  work_area: string;
  referral_code: string | null;
  kyc_name: string | null;
  aadhaar_masked: string | null;
  aadhaar_status: CheckStatus;
  selfie_status: CheckStatus;
  police_consent_at: string | null;
  police_status: CheckStatus;
  skill_test_status: CheckStatus;
  upi_id: string | null;
  upi_name: string | null;
  upi_status: CheckStatus;
  status: PartnerStatus;
  review_reason: string | null;
  helper_only: boolean;
  online: boolean;
  submitted_at: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface VerificationChecks {
  phone_otp: CheckStatus;
  aadhaar_ekyc: CheckStatus;
  photo_match: CheckStatus;
  upi_name: CheckStatus;
  police: CheckStatus;
  skill_test: CheckStatus;
}

export interface VerificationListItem {
  user_id: string;
  full_name: string;
  phone: string;
  trade: Trade;
  queue_status: QueueStatus;
  waiting_since: string;
  checks: VerificationChecks;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export interface VerificationQuery {
  status?: QueueStatus | "";
  q?: string;
  page?: number;
  page_size?: number;
}

export interface VerificationDetail {
  partner: PartnerProfile & { full_name: string; phone: string };
  checks: VerificationChecks;
  can_approve: boolean;
  approve_blocked_reason?: string;
  helper_only_until_skill_test: boolean;
}

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}
