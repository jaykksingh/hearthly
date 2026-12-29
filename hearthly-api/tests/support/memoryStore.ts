import { randomUUID } from 'node:crypto';
import { isIP } from 'node:net';
import {
  INVITE_TTL_HOURS,
  LOCKOUT,
  OTP,
  PARTNER_EDITABLE,
  type PartnerReview,
  type PartnerReviewOutcome,
  type PartnerRow,
  type QueueStatus,
  type VerificationSubject,
  type Address,
  type AddressInput,
  type AuditListItem,
  type AuditQuery,
  type CreateInviteOutcome,
  type CustomerOnboarding,
  type OtpSendReservation,
  type Setting,
  type StaffInvite,
  type StaffInviteStatus,
  type AttemptState,
  type AuthSubject,
  type RateLimitResult,
  type AuditEntry,
  type AuditRow,
  type MfaEnrolment,
  type MfaCodeClaim,
  type MfaEnrolmentClaim,
  type PasswordCheck,
  type Profile,
  type Role,
  type SessionState,
  type StaffDirectoryRow,
  type StaffMember,
  type StaffRole,
  type Store,
} from '../../src/data/types.js';

/** In-memory Store with the same semantics as the migrations (used by the unit suite). */
export class MemoryStore implements Store {
  readonly profiles = new Map<string, Profile>();
  readonly staff = new Map<string, StaffMember>();
  readonly attempts = new Map<
    string,
    { attempt_count: number; locked_until: string | null; updated_at: string }
  >();
  readonly rateLimits = new Map<string, { window_start: number; hits: number }>();
  readonly sessionsValidAfter = new Map<string, { at: string; reason: string }>();
  /** Two-step codes by `${userId}:${hash}` (mirrors public.mfa_used_codes). */
  readonly usedCodes = new Map<string, { accepted: boolean; until: number }>();
  /** Wired by the harness: MFA state lives in (fake) Supabase Auth, not in this store. */
  mfaEnrolled: (userId: string) => boolean = () => false;
  /** Wired by the harness: deleting auth.sessions ends the fake Auth sessions too. */
  onRevokeSessions: (userId: string) => void = () => {};
  readonly emails = new Map<string, string>();
  readonly enrolments = new Map<
    string,
    {
      status: 'creating' | 'ready';
      claim_id: string;
      claimed_at: number;
      expires_at: number;
      factor?: Omit<MfaEnrolment, 'expires_at'>;
    }
  >();
  readonly audit: AuditRow[] = [];
  readonly otp = new Map<
    string,
    {
      last_sent_at: number | null;
      send_count: number;
      window_started_at: number | null;
      verified_at: number | null;
    }
  >();
  readonly addresses = new Map<string, Address[]>();
  readonly referralCodes = new Map<string, string>();
  readonly invites: {
    id: string;
    email: string;
    staff_role: StaffRole;
    token_hash: string;
    invited_by: string | null;
    created_at: string;
    expires_at: string;
    accepted_at: string | null;
    accepted_user_id: string | null;
    revoked_at: string | null;
    revoked_by: string | null;
  }[] = [];
  /** Wired by the harness: auth.users lookups (the fake Supabase Auth owns accounts). */
  accountByPhone: (digits: string) => string | null = () => null;
  accountByEmail: (email: string) => string | null = () => null;
  /** Set to make the next insertAudit fail (to test that auditing is not best-effort). */
  failAudit = false;

  constructor(private readonly now: () => Date) {}

  /** Counts calls per method (e.g. to prove the staff list is one query). */
  readonly calls = new Map<string, number>();
  private count(name: string) {
    this.calls.set(name, (this.calls.get(name) ?? 0) + 1);
  }

  // ---- test helpers -------------------------------------------------------------------
  addProfile(p: Partial<Profile> & { id: string; role?: Role }): Profile {
    const ts = this.now().toISOString();
    const profile: Profile = {
      phone: null,
      email: null,
      full_name: null,
      avatar_url: null,
      role: 'customer',
      preferred_language: 'en',
      created_at: ts,
      updated_at: ts,
      ...p,
    };
    this.profiles.set(profile.id, profile);
    if (profile.email) this.emails.set(profile.email.toLowerCase(), profile.id);
    return profile;
  }

  addStaff(userId: string, staffRole: StaffRole): StaffMember {
    const row = { user_id: userId, staff_role: staffRole, created_at: this.now().toISOString() };
    this.staff.set(userId, row);
    return row;
  }

  auditActions(): string[] {
    return this.audit.map((a) => a.action);
  }

  // ---- Store ----------------------------------------------------------------------------
  async getProfile(id: string) {
    return this.profiles.get(id) ?? null;
  }

  async getAuthSubject(id: string): Promise<AuthSubject | null> {
    const profile = this.profiles.get(id);
    const revoked = this.sessionsValidAfter.get(id);
    return profile
      ? {
          profile,
          sessions_valid_after: revoked?.at ?? null,
          sessions_revoked_reason: revoked?.reason ?? null,
        }
      : null;
  }

  async getStaffMember(userId: string) {
    return this.staff.get(userId) ?? null;
  }

  /** Mirrors public.staff_directory(): one call. */
  async listStaff(): Promise<StaffDirectoryRow[]> {
    this.count('listStaff');
    return [...this.staff.values()]
      .filter((s) => this.profiles.has(s.user_id))
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((s) => {
        const p = this.profiles.get(s.user_id)!;
        return {
          ...s,
          full_name: p.full_name,
          email: p.email,
          mfa_enrolled: this.mfaEnrolled(s.user_id),
        };
      });
  }

  async findUserIdByEmail(email: string) {
    return this.emails.get(email.toLowerCase()) ?? null;
  }

  private attemptRow(key: string) {
    const now = this.now().getTime();
    const row = this.attempts.get(key) ?? {
      attempt_count: 0,
      locked_until: null,
      updated_at: this.now().toISOString(),
    };
    if (row.locked_until && Date.parse(row.locked_until) <= now) {
      row.attempt_count = 0;
      row.locked_until = null;
    }
    this.attempts.set(key, row);
    return row;
  }

  private attemptJson(
    row: { attempt_count: number; locked_until: string | null },
    allowed: boolean,
  ): AttemptState {
    const locked = !!row.locked_until && Date.parse(row.locked_until) > this.now().getTime();
    return {
      allowed,
      locked,
      locked_until: locked ? row.locked_until : null,
      attempt_count: row.attempt_count,
      attempts_left: locked ? 0 : Math.max(LOCKOUT.maxFailures - row.attempt_count, 0),
    };
  }

  private lockUntil() {
    return new Date(this.now().getTime() + LOCKOUT.lockMinutes * 60_000).toISOString();
  }

  /** Mirrors public.begin_auth_attempt() (synchronous, like the row lock). */
  async beginAttempt(key: string): Promise<AttemptState> {
    const row = this.attemptRow(key);
    if (row.locked_until) return this.attemptJson(row, false);
    row.attempt_count += 1;
    if (row.attempt_count > LOCKOUT.maxFailures) row.locked_until = this.lockUntil();
    row.updated_at = this.now().toISOString();
    return this.attemptJson(row, row.locked_until === null);
  }

  /** Mirrors public.record_auth_failure(). */
  async recordFailure(key: string): Promise<AttemptState> {
    const row = this.attemptRow(key);
    if (row.attempt_count >= LOCKOUT.maxFailures && !row.locked_until) {
      row.locked_until = this.lockUntil();
    }
    return this.attemptJson(row, false);
  }

  /** Mirrors public.refund_auth_attempt(). */
  async refundAttempt(key: string) {
    const row = this.attempts.get(key);
    if (row && !row.locked_until) row.attempt_count = Math.max(row.attempt_count - 1, 0);
  }

  async clearAttempts(key: string) {
    this.attempts.delete(key);
  }

  /** Mirrors public.hit_rate_limit(). */
  async hitRateLimit(key: string, limit: number, windowSeconds: number): Promise<RateLimitResult> {
    const now = this.now().getTime();
    const win = windowSeconds * 1000;
    let row = this.rateLimits.get(key);
    if (!row || row.window_start + win <= now) row = { window_start: now, hits: 0 };
    this.rateLimits.set(key, row);
    const reset_s = Math.max(Math.ceil((row.window_start + win - now) / 1000), 1);
    const window_start = new Date(row.window_start).toISOString();
    if (row.hits >= limit) {
      return { allowed: false, remaining: 0, retry_after_s: reset_s, reset_s, window_start };
    }
    row.hits += 1;
    return { allowed: true, remaining: limit - row.hits, retry_after_s: 0, reset_s, window_start };
  }

  /** Mirrors public.refund_rate_limit(). */
  async refundRateLimit(key: string, windowStart: string) {
    const row = this.rateLimits.get(key);
    if (row && row.window_start === Date.parse(windowStart)) row.hits = Math.max(row.hits - 1, 0);
  }

  /**
   * Mirrors public.check_password(): compares with what (fake) Supabase Auth stores. Wired by
   * the harness. Set `passwordCheckUnavailable` to act like a hash the database cannot
   * compare (or a failing check): Supabase Auth then decides.
   */
  storedPassword: (email: string) => { userId: string; password: string } | null = () => null;
  passwordCheckUnavailable = false;
  async checkPassword(email: string, candidates: string[]): Promise<PasswordCheck> {
    this.count('checkPassword');
    if (this.passwordCheckUnavailable) return { userId: null, match: null };
    const stored = this.storedPassword(email.toLowerCase());
    if (!stored) return { userId: null, match: -1 };
    return { userId: stored.userId, match: candidates.indexOf(stored.password) };
  }

  /** Mirrors the two reads behind SupabaseStore.sessionStates(). */
  async sessionStates(userIds: string[]): Promise<Map<string, SessionState>> {
    this.count('sessionStates');
    const out = new Map<string, SessionState>();
    for (const id of userIds) {
      const p = this.profiles.get(id);
      if (!p) continue;
      const revoked = this.sessionsValidAfter.get(id);
      out.set(id, {
        role: p.role,
        staff_role: this.staff.get(id)?.staff_role ?? null,
        sessions_valid_after: revoked?.at ?? null,
        sessions_revoked_reason: revoked?.reason ?? null,
      });
    }
    return out;
  }

  /** Mirrors public.revoke_user_sessions(). */
  async revokeUserSessions(userId: string, reason: string) {
    this.sessionsValidAfter.set(userId, { at: this.now().toISOString(), reason });
    this.onRevokeSessions(userId);
  }

  async claimMfaCode(userId: string, codeHash: string): Promise<MfaCodeClaim> {
    const now = this.now().getTime();
    const key = `${userId}:${codeHash}`;
    for (const [k, v] of this.usedCodes) {
      if (k.startsWith(`${userId}:`) && v.until <= now) this.usedCodes.delete(k);
    }
    const row = this.usedCodes.get(key);
    if (row) return row.accepted ? 'used' : 'checking';
    this.usedCodes.set(key, { accepted: false, until: now + 90_000 });
    return 'claimed';
  }

  async releaseMfaCode(userId: string, codeHash: string) {
    const key = `${userId}:${codeHash}`;
    if (this.usedCodes.get(key)?.accepted === false) this.usedCodes.delete(key);
  }

  async rememberMfaCode(userId: string, codeHash: string) {
    this.usedCodes.set(`${userId}:${codeHash}`, {
      accepted: true,
      until: this.now().getTime() + 90_000,
    });
  }

  /** Mirrors public.claim_mfa_enrolment() (15 min expiry, 30 s claim timeout). */
  async claimMfaEnrolment(userId: string): Promise<MfaEnrolmentClaim> {
    const now = this.now().getTime();
    const row = this.enrolments.get(userId);
    if (row?.status === 'ready' && row.expires_at > now && row.factor) {
      return { outcome: 'ready', enrolment: this.view(row) };
    }
    if (row?.status === 'creating' && row.claimed_at > now - 30_000) return { outcome: 'busy' };
    const claim_id = randomUUID();
    this.enrolments.set(userId, {
      status: 'creating',
      claim_id,
      claimed_at: now,
      expires_at: now + 15 * 60_000,
    });
    return { outcome: 'claimed', claim_id, stale_factor_id: row?.factor?.factor_id ?? null };
  }

  async completeMfaEnrolment(
    userId: string,
    claimId: string,
    factor: Omit<MfaEnrolment, 'expires_at'>,
  ) {
    const row = this.enrolments.get(userId);
    if (!row || row.claim_id !== claimId || row.status !== 'creating') return null;
    row.status = 'ready';
    row.factor = factor;
    return this.view(row);
  }

  async pendingMfaEnrolment(userId: string) {
    const row = this.enrolments.get(userId);
    if (row?.status !== 'ready' || row.expires_at <= this.now().getTime() || !row.factor) {
      return null;
    }
    return this.view(row);
  }

  async deleteMfaEnrolment(userId: string) {
    this.enrolments.delete(userId);
  }

  private view(row: { factor?: Omit<MfaEnrolment, 'expires_at'>; expires_at: number }) {
    return { ...row.factor!, expires_at: new Date(row.expires_at).toISOString() };
  }

  async insertAudit(entry: AuditEntry) {
    if (this.failAudit) throw new Error('audit insert failed (fake)');
    // Like the Postgres `inet` column: a malformed IP makes the insert fail.
    if (entry.ip != null && !isIP(entry.ip)) {
      throw new Error(`invalid input syntax for type inet: "${entry.ip}" (fake)`);
    }
    this.audit.push({
      id: randomUUID(),
      created_at: this.now().toISOString(),
      actor_id: entry.actor_id,
      action: entry.action,
      target_type: entry.target_type ?? null,
      target_id: entry.target_id ?? null,
      metadata: entry.metadata ?? {},
      ip: entry.ip ?? null,
    });
  }

  /** Mirrors the audit_logs query in SupabaseStore.listAudit (newest first, then names). */
  async listAudit(q: AuditQuery): Promise<{ items: AuditListItem[]; total: number }> {
    const rows = this.audit
      .map((r, i) => ({ r, i }))
      .filter(
        ({ r }) =>
          (!q.actor_id || r.actor_id === q.actor_id) &&
          (!q.action || r.action === q.action) &&
          (!q.target_type || r.target_type === q.target_type) &&
          (!q.target_id || r.target_id === q.target_id) &&
          (!q.from || Date.parse(r.created_at) >= Date.parse(q.from)) &&
          (!q.to || Date.parse(r.created_at) < Date.parse(q.to)),
      )
      .sort((a, b) => b.r.created_at.localeCompare(a.r.created_at) || b.i - a.i)
      .map(({ r }) => r);
    const page = rows.slice((q.page - 1) * q.page_size, q.page * q.page_size);
    const name = (id: string | null) => (id ? this.profiles.get(id) : undefined);
    return {
      total: rows.length,
      items: page.map((r) => {
        const actor = name(r.actor_id);
        const target = r.target_type === 'user' ? name(r.target_id) : undefined;
        return {
          ...r,
          actor_name: actor?.full_name ?? null,
          actor_email: actor?.email ?? null,
          target_name: target ? (target.full_name ?? target.email) : null,
        };
      }),
    };
  }

  // ---- Mobile phone sign-in (mirrors 20261117000100_phone_otp) ---------------------------
  async findUserIdByPhone(digits: string) {
    return this.accountByPhone(digits);
  }

  private otpRow(digits: string) {
    let row = this.otp.get(digits);
    if (!row) {
      row = { last_sent_at: null, send_count: 0, window_started_at: null, verified_at: null };
      this.otp.set(digits, row);
    }
    return row;
  }

  async beginOtpSend(digits: string, lockKey: string): Promise<OtpSendReservation> {
    const now = this.now().getTime();
    const lock = this.attempts.get(lockKey)?.locked_until;
    if (lock && Date.parse(lock) > now) {
      return { allowed: false, reason: 'locked', locked_until: lock };
    }
    const row = this.otpRow(digits);
    const win = OTP.sendWindowSeconds * 1000;
    if (row.window_started_at === null || row.window_started_at + win <= now) {
      row.window_started_at = now;
      row.send_count = 0;
    }
    let next = row.last_sent_at === null ? null : row.last_sent_at + OTP.resendSeconds * 1000;
    if (row.send_count >= OTP.maxSendsPerWindow) {
      next = Math.max(next ?? now, row.window_started_at + win);
    }
    if (next !== null && next > now) {
      return {
        allowed: false,
        reason: 'too_soon',
        retry_after_s: Math.max(Math.ceil((next - now) / 1000), 1),
      };
    }
    const previous = row.last_sent_at;
    row.last_sent_at = now;
    row.send_count += 1;
    return {
      allowed: true,
      sent_at: new Date(now).toISOString(),
      previous_sent_at: previous === null ? null : new Date(previous).toISOString(),
    };
  }

  async refundOtpSend(digits: string, sentAt: string, previousSentAt: string | null) {
    const row = this.otp.get(digits);
    if (!row || row.last_sent_at !== Date.parse(sentAt)) return;
    row.last_sent_at = previousSentAt === null ? null : Date.parse(previousSentAt);
    row.send_count = Math.max(row.send_count - 1, 0);
  }

  async otpCodeFresh(digits: string) {
    const sent = this.otp.get(digits)?.last_sent_at;
    return sent != null && sent > this.now().getTime() - OTP.codeValidSeconds * 1000;
  }

  async markPhoneVerified(digits: string) {
    const row = this.otpRow(digits);
    const first = row.verified_at === null;
    row.verified_at ??= this.now().getTime();
    return first;
  }

  // ---- Customer onboarding (mirrors save_customer_onboarding) ---------------------------
  async saveCustomerOnboarding(userId: string, input: CustomerOnboarding, address: AddressInput) {
    const profile = this.profiles.get(userId);
    if (!profile || profile.role !== 'customer') return null;
    const ts = this.now().toISOString();
    Object.assign(profile, { full_name: input.full_name, email: input.email, updated_at: ts });
    if (input.referral_code) this.referralCodes.set(userId, input.referral_code);
    const list = this.addresses.get(userId) ?? [];
    const current = list.find((a) => a.is_default);
    let saved: Address;
    if (current) {
      Object.assign(current, address, { updated_at: ts });
      saved = current;
    } else {
      saved = {
        ...address,
        id: randomUUID(),
        user_id: userId,
        is_default: true,
        created_at: ts,
        updated_at: ts,
      };
      list.push(saved);
    }
    this.addresses.set(userId, list);
    return { profile: { ...profile }, address: { ...saved } };
  }

  // ---- Partners (mirrors 20261229000100_partner_profiles) --------------------------------
  readonly partners = new Map<string, PartnerRow>();
  readonly aadhaarStates = new Map<string, { state: string; expires_at: number }>();
  /** Private bucket kyc-selfies, by path. */
  readonly selfies = new Map<string, { photo: Buffer; contentType: string }>();
  /** Wired by the harness: auth.users.last_sign_in_at. */
  everSignedIn: (userId: string) => boolean = () => false;

  addPartner(userId: string, patch: Partial<PartnerRow> = {}): PartnerRow {
    const ts = this.now().toISOString();
    const row: PartnerRow = {
      user_id: userId,
      trade: null,
      experience_years: null,
      work_area: null,
      referral_code: null,
      kyc_name: null,
      aadhaar_last4: null,
      aadhaar_reference: null,
      aadhaar_status: 'not_started',
      selfie_path: null,
      selfie_status: 'not_started',
      police_consent_at: null,
      police_status: 'not_started',
      skill_test_status: 'not_started',
      upi_id: null,
      upi_name: null,
      upi_status: 'not_started',
      status: 'draft',
      review_reason: null,
      helper_only: false,
      online: false,
      submitted_at: null,
      approved_at: null,
      created_at: ts,
      updated_at: ts,
      ...patch,
    };
    this.partners.set(userId, row);
    return row;
  }

  private savePartner(row: PartnerRow, patch: Partial<PartnerRow>) {
    Object.assign(row, patch, { updated_at: this.now().toISOString() });
    return { ...row };
  }

  private editablePartner(userId: string) {
    const row = this.partners.get(userId);
    return row && PARTNER_EDITABLE.includes(row.status) ? row : null;
  }

  async getPartner(userId: string) {
    const row = this.partners.get(userId);
    return row ? { ...row } : null;
  }

  async phoneVerified(digits: string) {
    return (this.otp.get(digits)?.verified_at ?? null) !== null;
  }

  async switchUnusedRole(userId: string, role: 'customer' | 'partner') {
    const profile = this.profiles.get(userId);
    if (!profile || profile.role === 'admin' || profile.full_name) return false;
    if (this.everSignedIn(userId)) return false;
    if (await this.phoneVerified((profile.phone ?? '').slice(1))) return false;
    profile.role = role;
    if (role === 'customer') this.partners.delete(userId);
    else if (!this.partners.has(userId)) this.addPartner(userId);
    return true;
  }

  async updatePartner(userId: string, patch: Partial<PartnerRow>) {
    const row = this.editablePartner(userId);
    return row ? this.savePartner(row, patch) : null;
  }

  async startAadhaar(userId: string, state: string, expiresAt: Date) {
    if (!this.editablePartner(userId)) return false;
    this.aadhaarStates.set(userId, { state, expires_at: expiresAt.getTime() });
    return true;
  }

  async consumeAadhaarState(userId: string, state: string, now: Date) {
    const open = this.aadhaarStates.get(userId);
    if (!open || open.state !== state || open.expires_at <= now.getTime()) return false;
    this.aadhaarStates.delete(userId);
    return true;
  }

  async setNameIfMissing(userId: string, fullName: string) {
    const profile = this.profiles.get(userId);
    if (profile) profile.full_name ??= fullName;
  }

  async setPartnerOnline(userId: string, online: boolean) {
    const row = this.partners.get(userId);
    return row?.status === 'approved' ? this.savePartner(row, { online }) : null;
  }

  async saveSelfie(path: string, photo: Buffer, contentType: string) {
    this.selfies.set(path, { photo, contentType });
  }

  async selfieExists(path: string) {
    return this.selfies.has(path);
  }

  async deleteOtherSelfies(userId: string, keepPath: string) {
    for (const path of this.selfies.keys()) {
      if (path.startsWith(`${userId}/`) && path !== keepPath) this.selfies.delete(path);
    }
  }

  private queueStatus(p: PartnerRow): QueueStatus {
    const open = (s: string) => s === 'not_started' || s === 'pending';
    const recent = Date.parse(p.submitted_at!) > this.now().getTime() - 24 * 3_600_000;
    if (recent && p.upi_status !== 'failed' && open(p.police_status) && open(p.skill_test_status)) {
      return 'new';
    }
    if (p.upi_status === 'failed') return 'name_mismatch';
    if (p.police_status !== 'passed') return 'police_pending';
    return p.skill_test_status !== 'passed' ? 'skill_test_due' : 'ready_to_approve';
  }

  async getVerification(userId: string): Promise<VerificationSubject | null> {
    const row = this.partners.get(userId);
    if (!row?.submitted_at) return null;
    const profile = this.profiles.get(userId);
    return {
      partner: { ...row },
      full_name: profile?.full_name ?? null,
      phone: profile?.phone ?? null,
      phone_verified: await this.phoneVerified((profile?.phone ?? '').slice(1)),
      queue_status: this.queueStatus(row),
    };
  }

  async listVerification(query: {
    status?: QueueStatus;
    q?: string;
    page: number;
    page_size: number;
  }) {
    const rows = [...this.partners.values()]
      .filter((p) => p.status === 'under_review')
      .sort((a, b) => a.submitted_at!.localeCompare(b.submitted_at!));
    const all = await Promise.all(rows.map(async (p) => (await this.getVerification(p.user_id))!));
    const q = query.q?.toLowerCase();
    const digits = q && /^[0-9 +-]*[0-9][0-9 +-]*$/.test(q) ? q.replace(/[^0-9]/g, '') : null;
    const items = all.filter(
      (s) =>
        (!query.status || s.queue_status === query.status) &&
        (!q ||
          (s.full_name ?? s.partner.kyc_name ?? '').toLowerCase().includes(q) ||
          (digits !== null && (s.phone ?? '').includes(digits))),
    );
    const from = (query.page - 1) * query.page_size;
    return { items: items.slice(from, from + query.page_size), total: items.length };
  }

  async reviewPartner(
    userId: string,
    review: PartnerReview,
    audit: AuditEntry & { actor_id: string },
  ): Promise<PartnerReviewOutcome> {
    const row = this.partners.get(userId);
    if (!row?.submitted_at) return 'not_found';
    const skillOnly =
      review.action === 'checks' && row.status === 'approved' && review.police === undefined;
    if (row.status !== 'under_review' && !skillOnly) return 'not_under_review';
    if (review.action === 'approve' && row.police_status !== 'passed') return 'police_not_passed';
    const extra =
      review.action === 'approve'
        ? { helper_only: row.skill_test_status !== 'passed', upi_status: row.upi_status }
        : review.action === 'checks'
          ? { from: { police: row.police_status, skill_test: row.skill_test_status } }
          : {};
    // One transaction: when the audit entry fails, nothing changes.
    await this.insertAudit({ ...audit, metadata: { ...audit.metadata, ...extra } });
    if (review.action === 'approve') {
      this.savePartner(row, {
        status: 'approved',
        approved_at: this.now().toISOString(),
        review_reason: null,
        helper_only: row.skill_test_status !== 'passed',
      });
    } else if (review.action === 'reject') {
      this.savePartner(row, { status: 'not_approved', review_reason: review.reason });
    } else if (review.action === 'checks') {
      const skill = review.skill_test ?? row.skill_test_status;
      this.savePartner(row, {
        police_status: review.police ?? row.police_status,
        skill_test_status: skill,
        helper_only: row.status === 'approved' ? skill !== 'passed' : row.helper_only,
      });
    }
    return 'ok';
  }

  // ---- Settings (mirrors the settings table) ------------------------------------------
  readonly settings = new Map<string, Setting>();
  async getSetting(key: string) {
    const row = this.settings.get(key);
    return row ? structuredClone(row) : null;
  }
  async putSetting(key: string, value: unknown, updatedBy: string) {
    const row = { key, value, updated_by: updatedBy, updated_at: this.now().toISOString() };
    this.settings.set(key, row);
    return structuredClone(row);
  }

  // ---- Staff and roles (mirrors 20261117000300_staff_invites) ----------------------------
  async updateStaffRole(userId: string, role: StaffRole) {
    const row = this.staff.get(userId);
    if (!row) return null;
    row.staff_role = role;
    return { ...row };
  }

  private inviteView(v: MemoryStore['invites'][number]): StaffInvite {
    const by = v.invited_by ? this.profiles.get(v.invited_by) : undefined;
    return {
      id: v.id,
      email: v.email,
      staff_role: v.staff_role,
      invited_by: v.invited_by,
      invited_by_name: by ? (by.full_name ?? by.email) : null,
      created_at: v.created_at,
      expires_at: v.expires_at,
    };
  }

  private isOpen(v: MemoryStore['invites'][number]) {
    return v.accepted_at === null && v.revoked_at === null;
  }

  async createStaffInvite(input: {
    email: string;
    staff_role: StaffRole;
    token_hash: string;
    invited_by: string;
  }): Promise<CreateInviteOutcome> {
    const now = this.now().getTime();
    const uid = this.accountByEmail(input.email);
    if (uid) return { outcome: this.staff.has(uid) ? 'already_staff' : 'email_in_use' };
    let replaced: string | null = null;
    const open = this.invites.find((v) => v.email === input.email && this.isOpen(v));
    if (open) {
      if (Date.parse(open.expires_at) > now) {
        return { outcome: 'pending', invite: this.inviteView(open) };
      }
      open.revoked_at = new Date(now).toISOString();
      replaced = open.id;
    }
    const row = {
      id: randomUUID(),
      email: input.email,
      staff_role: input.staff_role,
      token_hash: input.token_hash,
      invited_by: input.invited_by,
      created_at: new Date(now).toISOString(),
      expires_at: new Date(now + INVITE_TTL_HOURS * 3_600_000).toISOString(),
      accepted_at: null,
      accepted_user_id: null,
      revoked_at: null,
      revoked_by: null,
    };
    this.invites.push(row);
    return { outcome: 'created', invite: this.inviteView(row), replaced_id: replaced };
  }

  async listStaffInvites() {
    const now = this.now().getTime();
    return this.invites
      .filter((v) => this.isOpen(v))
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((v) => ({ ...this.inviteView(v), expired: Date.parse(v.expires_at) <= now }));
  }

  async revokeStaffInvite(id: string, by: string) {
    const v = this.invites.find((x) => x.id === id && this.isOpen(x));
    if (!v) return null;
    v.revoked_at = this.now().toISOString();
    v.revoked_by = by;
    return this.inviteView(v);
  }

  async findStaffInviteByToken(hash: string) {
    const v = this.invites.find((x) => x.token_hash === hash);
    if (!v) return null;
    const status: StaffInviteStatus = v.accepted_at
      ? 'accepted'
      : v.revoked_at
        ? 'revoked'
        : Date.parse(v.expires_at) <= this.now().getTime()
          ? 'expired'
          : 'pending';
    return { ...this.inviteView(v), status };
  }

  /** Mirrors complete_staff_invite(): all or nothing, audit entry included. */
  async completeStaffInvite(
    inviteId: string,
    userId: string,
    fullName: string,
    audit: AuditEntry & { actor_id: string },
  ) {
    const v = this.invites.find((x) => x.id === inviteId);
    if (!v || !this.isOpen(v) || Date.parse(v.expires_at) <= this.now().getTime()) return false;
    const profile = this.profiles.get(userId);
    if (!profile) throw new Error('complete_staff_invite: no profile (fake)');
    // The audit row is part of the transaction: if it cannot be written, nothing changes.
    if (this.failAudit) throw new Error('audit insert failed (fake)');
    v.accepted_at = this.now().toISOString();
    v.accepted_user_id = userId;
    Object.assign(profile, { role: 'admin', full_name: fullName, email: v.email });
    this.emails.set(v.email, userId);
    this.addStaff(userId, v.staff_role);
    await this.insertAudit(audit);
    return true;
  }
}
