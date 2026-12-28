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

export type DocumentKind =
  "aadhaar" | "selfie" | "upi" | "police_form" | "other";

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

export interface VerificationDetail {
  partner: PartnerProfile & { full_name: string; phone: string };
  checks: VerificationChecks;
  can_approve: boolean;
  approve_blocked_reason?: string;
  helper_only_until_skill_test: boolean;
}
