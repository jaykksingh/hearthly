/** Row shapes and the data-access port. Contract: API_CONTRACT_M1.md. */

export type Role = 'customer' | 'partner' | 'admin';
export type StaffRole = 'super_admin' | 'ops' | 'verification' | 'finance' | 'support';
export const STAFF_ROLES: readonly StaffRole[] = [
  'super_admin',
  'ops',
  'verification',
  'finance',
  'support',
];

export interface Profile {
  id: string;
  phone: string | null;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  role: Role;
  preferred_language: 'en' | 'hi';
  created_at: string;
  updated_at: string;
}

export interface StaffMember {
  user_id: string;
  staff_role: StaffRole;
  created_at: string;
}

export interface StaffDirectoryRow extends StaffMember {
  full_name: string | null;
  email: string | null;
  mfa_enrolled: boolean;
}

/** What the auth middleware needs about the caller, in one read. */
export interface AuthSubject {
  profile: Profile;
  /** Sessions started before this time were revoked (sign out everywhere). */
  sessions_valid_after: string | null;
  /** Why (e.g. mfa_reset), shown to the person when they are signed out. */
  sessions_revoked_reason: string | null;
}

/**
 * Lock state for a sign-in key, computed by the database (its clock is the only one used,
 * so the API never compares timestamps for the lockout). `allowed` answers "may this
 * attempt go ahead" for beginAttempt(); it is false in every other result.
 */
export interface AttemptState {
  allowed: boolean;
  locked: boolean;
  locked_until: string | null;
  attempt_count: number;
  attempts_left: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retry_after_s: number;
  /** Seconds until the window ends. */
  reset_s: number;
  /** Identifies the window, for refundRateLimit(). */
  window_start: string;
}

/**
 * Which stored password matched (checkPassword): `match` is the index of the matching
 * candidate, -1 when none did (or nobody has the email: `userId` null), or null when the
 * database cannot tell (hash not bcrypt, check failed) and Supabase Auth has to decide.
 */
export interface PasswordCheck {
  userId: string | null;
  match: number | null;
}

/** What the session event stream re-checks for each connected person. */
export interface SessionState {
  role: Role;
  staff_role: StaffRole | null;
  sessions_valid_after: string | null;
  sessions_revoked_reason: string | null;
}

/** A pending authenticator (TOTP factor created, code not yet verified). */
export interface MfaEnrolment {
  factor_id: string;
  /** SVG data URI. */
  qr_code: string;
  secret: string;
  expires_at: string;
}

export type MfaEnrolmentClaim =
  | { outcome: 'ready'; enrolment: MfaEnrolment }
  | { outcome: 'claimed'; claim_id: string; stale_factor_id: string | null }
  | { outcome: 'busy' };

export type MfaCodeClaim = 'claimed' | 'used' | 'checking';

export interface AuditEntry {
  actor_id: string | null;
  action: string;
  target_type?: string | null;
  target_id?: string | null;
  metadata?: Record<string, unknown>;
  ip?: string | null;
}

export interface AuditRow extends Required<AuditEntry> {
  id: string;
  created_at: string;
}

/** GET /admin/audit-logs filters (ADM-AUD-01). Times are ISO-8601; `to` is exclusive. */
export interface AuditQuery {
  actor_id?: string;
  action?: string;
  target_type?: string;
  target_id?: string;
  from?: string;
  to?: string;
  page: number;
  page_size: number;
}

/** An audit entry with the names of the people involved (one extra read per page). */
export interface AuditListItem extends AuditRow {
  actor_name: string | null;
  actor_email: string | null;
  /** For `target_type = user`: the person's name or email. */
  target_name: string | null;
}

// ---- Mobile phone sign-in (API-AUTH-01/02) --------------------------------------------------

/** OTP rules (API-AUTH-02). The wrong-code lockout reuses LOCKOUT through auth_attempts. */
export const OTP = {
  /** Seconds before another code can be sent to the same number. */
  resendSeconds: 30,
  /** At most this many codes per number per window (stops SMS bombing of one number). */
  maxSendsPerWindow: 5,
  sendWindowSeconds: 3600,
  /** A verify with no code sent in this long answers OTP_EXPIRED. */
  codeValidSeconds: 600,
} as const;

export type OtpSendReservation =
  | { allowed: true; sent_at: string; previous_sent_at: string | null }
  | { allowed: false; reason: 'locked'; locked_until: string }
  | { allowed: false; reason: 'too_soon'; retry_after_s: number };

export type GateApproval = 'gate_app' | 'call_me' | 'guard_desk' | 'no_gate';

/** API_CONTRACT_M1 `AddressInput`, normalised (absent optional fields are null). */
export interface AddressInput {
  kind: 'flat' | 'house';
  label: string;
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
}

export interface Address extends AddressInput {
  id: string;
  user_id: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface CustomerOnboarding {
  full_name: string;
  email: string | null;
  referral_code: string | null;
}

// ---- Partner onboarding and verification (API-AUTH-05/06/07, ADM-VER) -------------------------

export const TRADES = [
  'house_help',
  'cook',
  'electrician',
  'plumber',
  'carpenter',
  'painter',
  'mason',
  'helper',
  'party_helper',
] as const;
export type Trade = (typeof TRADES)[number];
export type PartnerStatus = 'draft' | 'under_review' | 'approved' | 'not_approved';
export const CHECK_STATUSES = ['not_started', 'pending', 'passed', 'failed'] as const;
export type CheckStatus = (typeof CHECK_STATUSES)[number];
export const QUEUE_STATUSES = [
  'new',
  'police_pending',
  'name_mismatch',
  'skill_test_due',
  'ready_to_approve',
] as const;
export type QueueStatus = (typeof QUEUE_STATUSES)[number];

/** A partner_profiles row, without the DigiLocker request state (it never leaves the store). */
export interface PartnerRow {
  user_id: string;
  trade: Trade | null;
  experience_years: number | null;
  work_area: string | null;
  referral_code: string | null;
  kyc_name: string | null;
  aadhaar_last4: string | null;
  aadhaar_reference: string | null;
  aadhaar_status: CheckStatus;
  selfie_path: string | null;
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

/** The worker may change their application only in these states. */
export const PARTNER_EDITABLE: readonly PartnerStatus[] = ['draft', 'not_approved'];

export interface VerificationSubject {
  partner: PartnerRow;
  full_name: string | null;
  phone: string | null;
  phone_verified: boolean;
  queue_status: QueueStatus;
}

export type PartnerReview =
  | { action: 'approve' }
  | { action: 'reject'; reason: string }
  | { action: 'checks'; police?: CheckStatus; skill_test?: CheckStatus }
  /** Changes nothing: a document was requested, the police check was chased. */
  | { action: 'record' };

export type PartnerReviewOutcome = 'ok' | 'not_found' | 'not_under_review' | 'police_not_passed';

// ---- Staff invites (ADM-STF-02) ---------------------------------------------------------------

export interface StaffInvite {
  id: string;
  email: string;
  staff_role: StaffRole;
  invited_by: string | null;
  invited_by_name: string | null;
  created_at: string;
  expires_at: string;
}

export type StaffInviteStatus = 'pending' | 'expired' | 'accepted' | 'revoked';

export type CreateInviteOutcome =
  | { outcome: 'created'; invite: StaffInvite; replaced_id: string | null }
  | { outcome: 'pending'; invite: StaffInvite }
  | { outcome: 'already_staff' }
  | { outcome: 'email_in_use' };

/** A row of the settings table (business rules edited from the console). */
export interface Setting {
  key: string;
  value: unknown;
  updated_by: string | null;
  updated_at: string;
}

/** settings key of the two-step deadline (ADM-STF-04): `{ required_by: "YYYY-MM-DD" | null }`. */
export const STAFF_MFA_REQUIRED_BY = 'staff_mfa_required_by';

/** Invites are valid for this long. */
export const INVITE_TTL_HOURS = 168;

/** Lockout policy (API-AUTH-08): five wrong passwords (or codes) lock for 15 minutes. */
export const LOCKOUT = { maxFailures: 5, lockMinutes: 15 } as const;

/**
 * Per client IP limits, on top of the per-account lockout (LOCKOUT). Each attempt takes a
 * slot BEFORE the password or code is checked (atomic in the database, so parallel requests
 * cannot get more through than the limit):
 * - attempts: every attempt counts (30 per 5 minutes, the same as Supabase Auth's default).
 * - failures: the slot is given back when the attempt did not fail (right password, or
 *   Supabase Auth could not check it), so only wrong passwords / codes use it up.
 * The API-wide limit on all requests is RATE_LIMIT_REQUESTS_PER_MINUTE (in memory).
 */
export const RATE_LIMITS = {
  signInAttempts: { limit: 30, windowSeconds: 300 },
  signInFailures: { limit: 20, windowSeconds: 900 },
  mfaAttempts: { limit: 30, windowSeconds: 300 },
  mfaFailures: { limit: 20, windowSeconds: 900 },
  /**
   * Mobile OTP, per client IP (the per-number rules in OTP do most of the work). Generous,
   * because mobile carriers put many people behind one IPv4 address.
   */
  otpSends: { limit: 60, windowSeconds: 900 },
  otpAttempts: { limit: 120, windowSeconds: 900 },
  otpFailures: { limit: 60, windowSeconds: 900 },
  /** Public invite pages (the token is 256 random bits; this only stops floods). */
  inviteChecks: { limit: 60, windowSeconds: 900 },
  /** Per partner and kind of check (DigiLocker, selfie, UPI): each one is a paid vendor call. */
  kycChecks: { limit: 20, windowSeconds: 3600 },
} as const;

/**
 * Data access used by the routes. `SupabaseStore` is the real one (service role);
 * tests use the in-memory fake in tests/support/memoryStore.ts.
 */
export interface Store {
  getProfile(id: string): Promise<Profile | null>;
  /** Profile plus session revocation stamp, in one read (auth middleware). */
  getAuthSubject(id: string): Promise<AuthSubject | null>;
  getStaffMember(userId: string): Promise<StaffMember | null>;
  /** Staff with profile fields and MFA state, in one query. */
  listStaff(): Promise<StaffDirectoryRow[]>;

  /** Auth user id for an email (case-insensitive), or null when nobody has it. */
  findUserIdByEmail(email: string): Promise<string | null>;
  /**
   * Checks password candidates against the account's stored hash, in the database, so a
   * wrong password never reaches Supabase Auth. Never throws: when the check cannot be done
   * it answers { userId: null, match: null } and the caller asks Supabase Auth instead.
   */
  checkPassword(email: string, candidates: string[]): Promise<PasswordCheck>;

  /** Reserves one attempt (counted before the check, so parallel attempts cannot pass the limit). */
  beginAttempt(key: string): Promise<AttemptState>;
  /** The reserved attempt failed; locks the key when the limit is reached. */
  recordFailure(key: string): Promise<AttemptState>;
  /** The reserved attempt never reached the check (provider error, rate limit). */
  refundAttempt(key: string): Promise<void>;
  clearAttempts(key: string): Promise<void>;

  /** Takes one slot in a fixed-window limit (refused, and not counted, when it is full). */
  hitRateLimit(key: string, limit: number, windowSeconds: number): Promise<RateLimitResult>;
  /** Gives a slot back, if its window (from hitRateLimit) is still the current one. */
  refundRateLimit(key: string, windowStart: string): Promise<void>;

  /** Signs the user out everywhere: deletes their sessions and stamps sessions_valid_after. */
  revokeUserSessions(userId: string, reason: string): Promise<void>;
  /** Role, staff role and revocation stamp for several people at once (session events). */
  sessionStates(userIds: string[]): Promise<Map<string, SessionState>>;

  /**
   * Claims a code (hash) before it is checked: `used` when it was accepted in the last 90
   * seconds, `checking` while another request checks the same code.
   */
  claimMfaCode(userId: string, codeHash: string): Promise<MfaCodeClaim>;
  /** Gives back a claimed code that was not accepted. */
  releaseMfaCode(userId: string, codeHash: string): Promise<void>;
  /** Marks a claimed code as accepted (refused for the next 90 seconds). */
  rememberMfaCode(userId: string, codeHash: string): Promise<void>;

  claimMfaEnrolment(userId: string): Promise<MfaEnrolmentClaim>;
  /** Stores the created factor; null when the claim was lost to another request. */
  completeMfaEnrolment(
    userId: string,
    claimId: string,
    factor: Omit<MfaEnrolment, 'expires_at'>,
  ): Promise<MfaEnrolment | null>;
  /** The unexpired, ready enrolment, or null. */
  pendingMfaEnrolment(userId: string): Promise<MfaEnrolment | null>;
  deleteMfaEnrolment(userId: string): Promise<void>;

  insertAudit(entry: AuditEntry): Promise<void>;
  /** Newest first, with actor and target names (ADM-AUD-01). */
  listAudit(query: AuditQuery): Promise<{ items: AuditListItem[]; total: number }>;

  // ---- Mobile phone sign-in -------------------------------------------------------------
  /** Auth user id for a phone (digits only, no +), or null. */
  findUserIdByPhone(phoneDigits: string): Promise<string | null>;
  /**
   * Reserves a code send (atomic: parallel requests cannot send more than allowed). Refused
   * while the number is locked (`lockKey`, five wrong codes) or too soon after the last send.
   */
  beginOtpSend(phoneDigits: string, lockKey: string): Promise<OtpSendReservation>;
  /** The reserved send did not happen (Supabase or the SMS provider failed): undo it. */
  refundOtpSend(phoneDigits: string, sentAt: string, previousSentAt: string | null): Promise<void>;
  /** Was a code sent to this number in the last OTP.codeValidSeconds? */
  otpCodeFresh(phoneDigits: string): Promise<boolean>;
  /** Records a successful verify; true when it is the first for this number. */
  markPhoneVerified(phoneDigits: string): Promise<boolean>;

  // ---- Customer onboarding --------------------------------------------------------------
  /**
   * Saves the name, email and default address in one transaction (idempotent: a second call
   * updates both). Null when the user is not a customer.
   */
  saveCustomerOnboarding(
    userId: string,
    profile: CustomerOnboarding,
    address: AddressInput,
  ): Promise<{ profile: Profile; address: Address } | null>;

  // ---- Partner onboarding ---------------------------------------------------------------
  getPartner(userId: string): Promise<PartnerRow | null>;
  /** Whether anyone has ever signed in with this number (otp_attempts.verified_at). */
  phoneVerified(digits: string): Promise<boolean>;
  /** Customer <-> partner for an account nobody has signed in to yet. False: it was used. */
  switchUnusedRole(userId: string, role: 'customer' | 'partner'): Promise<boolean>;
  /** Changes the application while it is editable (PARTNER_EDITABLE); null when it is not. */
  updatePartner(
    userId: string,
    patch: Partial<Omit<PartnerRow, 'user_id' | 'created_at' | 'updated_at'>>,
  ): Promise<PartnerRow | null>;
  /** Remembers the DigiLocker request (replaces an earlier one). False: not editable. */
  startAadhaar(userId: string, state: string, expiresAt: Date): Promise<boolean>;
  /** Uses up the DigiLocker request: true once, for the right person, before it expires. */
  consumeAadhaarState(userId: string, state: string, now: Date): Promise<boolean>;
  /** Sets the profile name from the ID document when the person has none yet. */
  setNameIfMissing(userId: string, fullName: string): Promise<void>;
  /** Null unless the partner is approved. */
  setPartnerOnline(userId: string, online: boolean): Promise<PartnerRow | null>;
  /** Private storage for KYC selfies. Paths start with the owner's user id. */
  saveSelfie(path: string, photo: Buffer, contentType: string): Promise<void>;
  selfieExists(path: string): Promise<boolean>;
  /** Deletes the person's selfies except `keepPath`. */
  deleteOtherSelfies(userId: string, keepPath: string): Promise<void>;

  // ---- Verification queue ---------------------------------------------------------------
  /** Applications under review, oldest first. */
  listVerification(query: {
    status?: QueueStatus;
    q?: string;
    page: number;
    page_size: number;
  }): Promise<{ items: VerificationSubject[]; total: number }>;
  /** Null when the person is not a partner or has not submitted an application. */
  getVerification(userId: string): Promise<VerificationSubject | null>;
  /** A staff action and its audit entry, in one transaction. */
  reviewPartner(
    userId: string,
    review: PartnerReview,
    audit: AuditEntry & { actor_id: string },
  ): Promise<PartnerReviewOutcome>;

  // ---- Settings (business rules; written through the API only) --------------------------
  getSetting(key: string): Promise<Setting | null>;
  /** Creates or replaces the setting, stamping who changed it. */
  putSetting(key: string, value: unknown, updatedBy: string): Promise<Setting>;

  // ---- Staff and roles (ADM-STF) --------------------------------------------------------
  /** Changes a staff member's role; null when they have no staff row. */
  updateStaffRole(userId: string, role: StaffRole): Promise<StaffMember | null>;
  createStaffInvite(input: {
    email: string;
    staff_role: StaffRole;
    token_hash: string;
    invited_by: string;
  }): Promise<CreateInviteOutcome>;
  /** Invites nobody has accepted or revoked (expired ones too), newest first. */
  listStaffInvites(): Promise<(StaffInvite & { expired: boolean })[]>;
  /** Revokes an open invite; null when it is not open (accepted, revoked or unknown). */
  revokeStaffInvite(id: string, by: string): Promise<StaffInvite | null>;
  findStaffInviteByToken(
    tokenHash: string,
  ): Promise<(StaffInvite & { status: StaffInviteStatus }) | null>;
  /**
   * Turns the new account into staff: admin role, name, staff row, invite accepted, and the
   * audit entry, all in one transaction (no access without its audit row, and no audit row
   * for an acceptance that did not happen). False when the invite stopped being open
   * (revoked or expired meanwhile): nothing is changed or written.
   */
  completeStaffInvite(
    inviteId: string,
    userId: string,
    fullName: string,
    audit: AuditEntry & { actor_id: string },
  ): Promise<boolean>;
}
