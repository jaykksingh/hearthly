import type { SupabaseClient } from '@supabase/supabase-js';
import { silentLogger, type Logger } from '../http/logger.js';
import {
  LOCKOUT,
  OTP,
  INVITE_TTL_HOURS,
  type Address,
  type AddressInput,
  type AttemptState,
  type AuditEntry,
  type AuditListItem,
  type AuditQuery,
  type AuditRow,
  type CreateInviteOutcome,
  type CustomerOnboarding,
  type OtpSendReservation,
  PARTNER_EDITABLE,
  type PartnerReview,
  type PartnerReviewOutcome,
  type PartnerRow,
  type QueueStatus,
  type VerificationSubject,
  type Setting,
  type StaffInvite,
  type StaffInviteStatus,
  type AuthSubject,
  type PasswordCheck,
  type RateLimitResult,
  type Role,
  type SessionState,
  type StaffRole,
  type MfaCodeClaim,
  type MfaEnrolment,
  type MfaEnrolmentClaim,
  type Profile,
  type StaffDirectoryRow,
  type StaffMember,
  type Store,
} from './types.js';

const PROFILE_COLUMNS =
  'id, phone, email, full_name, avatar_url, role, preferred_language, created_at, updated_at';

const PARTNER_COLUMNS =
  'user_id, trade, experience_years, work_area, referral_code, kyc_name, aadhaar_last4, aadhaar_reference, aadhaar_status, selfie_path, selfie_status, police_consent_at, police_status, skill_test_status, upi_id, upi_name, upi_status, status, review_reason, helper_only, online, submitted_at, approved_at, created_at, updated_at';

const SELFIES = 'kyc-selfies';

const auditJson = (audit: AuditEntry) => ({
  actor_id: audit.actor_id,
  action: audit.action,
  target_type: audit.target_type ?? null,
  target_id: audit.target_id ?? null,
  metadata: audit.metadata ?? {},
  ip: audit.ip ?? null,
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function fail(op: string, error: { message: string; code?: string }): never {
  throw new Error(`supabase ${op} failed: ${error.code ?? ''} ${error.message}`.trim());
}

/** Store backed by Postgres through the service-role client (bypasses RLS; server only). */
export class SupabaseStore implements Store {
  constructor(
    private readonly db: SupabaseClient,
    private readonly logger: Logger = silentLogger,
  ) {}

  async getProfile(id: string): Promise<Profile | null> {
    const { data, error } = await this.db
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('id', id)
      .maybeSingle();
    if (error) fail('getProfile', error);
    return (data as Profile | null) ?? null;
  }

  async getAuthSubject(id: string): Promise<AuthSubject | null> {
    const { data, error } = await this.db
      .from('profiles')
      .select(`${PROFILE_COLUMNS}, sessions_valid_after, sessions_revoked_reason`)
      .eq('id', id)
      .maybeSingle();
    if (error) fail('getAuthSubject', error);
    if (!data) return null;
    const { sessions_valid_after, sessions_revoked_reason, ...profile } = data as Profile & {
      sessions_valid_after: string | null;
      sessions_revoked_reason: string | null;
    };
    return { profile, sessions_valid_after, sessions_revoked_reason };
  }

  async getStaffMember(userId: string): Promise<StaffMember | null> {
    const { data, error } = await this.db
      .from('staff_members')
      .select('user_id, staff_role, created_at')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) fail('getStaffMember', error);
    return (data as StaffMember | null) ?? null;
  }

  async listStaff(): Promise<StaffDirectoryRow[]> {
    // One query: profile fields and MFA state come from a SQL function over auth.mfa_factors.
    const { data, error } = await this.db.rpc('staff_directory');
    if (error) fail('listStaff', error);
    return (data ?? []) as StaffDirectoryRow[];
  }

  async findUserIdByEmail(email: string): Promise<string | null> {
    const { data, error } = await this.db.rpc('user_id_by_email', { p_email: email });
    if (error) fail('findUserIdByEmail', error);
    return (data as string | null) ?? null;
  }

  async checkPassword(email: string, candidates: string[]): Promise<PasswordCheck> {
    const { data, error } = await this.db.rpc('check_password', {
      p_email: email,
      p_candidates: candidates,
    });
    if (error || !data) {
      // Not fatal: Supabase Auth checks the password instead (one call per candidate).
      this.logger.error('check_password failed; falling back to Supabase Auth', {
        error: error ? `${error.code ?? ''} ${error.message}`.trim() : 'no data',
      });
      return { userId: null, match: null };
    }
    // SQL answers a 1-based index, 0 for none, -1 when the hash cannot be compared there,
    // and null for an email nobody has.
    const r = data as { user_id: string | null; match: number | null };
    if (r.match === null || r.match === 0) return { userId: r.user_id, match: -1 };
    if (r.match < 0) return { userId: r.user_id, match: null };
    return { userId: r.user_id, match: r.match - 1 };
  }

  async beginAttempt(key: string): Promise<AttemptState> {
    const { data, error } = await this.db.rpc('begin_auth_attempt', {
      p_key: key,
      p_max: LOCKOUT.maxFailures,
      p_lock_minutes: LOCKOUT.lockMinutes,
    });
    if (error) fail('beginAttempt', error);
    return data as AttemptState;
  }

  async recordFailure(key: string): Promise<AttemptState> {
    const { data, error } = await this.db.rpc('record_auth_failure', {
      p_key: key,
      p_max: LOCKOUT.maxFailures,
      p_lock_minutes: LOCKOUT.lockMinutes,
    });
    if (error) fail('recordFailure', error);
    return data as AttemptState;
  }

  async refundAttempt(key: string): Promise<void> {
    const { error } = await this.db.rpc('refund_auth_attempt', { p_key: key });
    if (error) fail('refundAttempt', error);
  }

  async clearAttempts(key: string): Promise<void> {
    const { error } = await this.db.rpc('clear_auth_attempts', { p_key: key });
    if (error) fail('clearAttempts', error);
  }

  async hitRateLimit(key: string, limit: number, windowSeconds: number): Promise<RateLimitResult> {
    const { data, error } = await this.db.rpc('hit_rate_limit', {
      p_key: key,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    });
    if (error) fail('hitRateLimit', error);
    return data as RateLimitResult;
  }

  async refundRateLimit(key: string, windowStart: string): Promise<void> {
    const { error } = await this.db.rpc('refund_rate_limit', {
      p_key: key,
      p_window_start: windowStart,
    });
    if (error) fail('refundRateLimit', error);
  }

  async revokeUserSessions(userId: string, reason: string): Promise<void> {
    const { error } = await this.db.rpc('revoke_user_sessions', {
      p_user_id: userId,
      p_reason: reason,
    });
    if (error) fail('revokeUserSessions', error);
  }

  async sessionStates(userIds: string[]): Promise<Map<string, SessionState>> {
    const out = new Map<string, SessionState>();
    if (userIds.length === 0) return out;
    const [profiles, staff] = await Promise.all([
      this.db
        .from('profiles')
        .select('id, role, sessions_valid_after, sessions_revoked_reason')
        .in('id', userIds),
      this.db.from('staff_members').select('user_id, staff_role').in('user_id', userIds),
    ]);
    if (profiles.error) fail('sessionStates', profiles.error);
    if (staff.error) fail('sessionStates', staff.error);
    const roles = new Map(
      (staff.data as { user_id: string; staff_role: StaffRole }[]).map((s) => [
        s.user_id,
        s.staff_role,
      ]),
    );
    for (const p of profiles.data as {
      id: string;
      role: Role;
      sessions_valid_after: string | null;
      sessions_revoked_reason: string | null;
    }[]) {
      out.set(p.id, {
        role: p.role,
        staff_role: roles.get(p.id) ?? null,
        sessions_valid_after: p.sessions_valid_after,
        sessions_revoked_reason: p.sessions_revoked_reason,
      });
    }
    return out;
  }

  async claimMfaCode(userId: string, codeHash: string): Promise<MfaCodeClaim> {
    const { data, error } = await this.db.rpc('claim_mfa_code', {
      p_user_id: userId,
      p_code_hash: codeHash,
    });
    if (error) fail('claimMfaCode', error);
    return data as MfaCodeClaim;
  }

  async releaseMfaCode(userId: string, codeHash: string): Promise<void> {
    const { error } = await this.db.rpc('release_mfa_code', {
      p_user_id: userId,
      p_code_hash: codeHash,
    });
    if (error) fail('releaseMfaCode', error);
  }

  async rememberMfaCode(userId: string, codeHash: string): Promise<void> {
    const { error } = await this.db.rpc('remember_mfa_code', {
      p_user_id: userId,
      p_code_hash: codeHash,
    });
    if (error) fail('rememberMfaCode', error);
  }

  async claimMfaEnrolment(userId: string): Promise<MfaEnrolmentClaim> {
    const { data, error } = await this.db.rpc('claim_mfa_enrolment', { p_user_id: userId });
    if (error) fail('claimMfaEnrolment', error);
    const r = data as {
      outcome: MfaEnrolmentClaim['outcome'];
      claim_id: string | null;
      stale_factor_id: string | null;
      enrolment: MfaEnrolment | null;
    };
    if (r.outcome === 'ready' && r.enrolment) return { outcome: 'ready', enrolment: r.enrolment };
    if (r.outcome === 'claimed' && r.claim_id) {
      return { outcome: 'claimed', claim_id: r.claim_id, stale_factor_id: r.stale_factor_id };
    }
    return { outcome: 'busy' };
  }

  async completeMfaEnrolment(
    userId: string,
    claimId: string,
    factor: Omit<MfaEnrolment, 'expires_at'>,
  ): Promise<MfaEnrolment | null> {
    const { data, error } = await this.db.rpc('complete_mfa_enrolment', {
      p_user_id: userId,
      p_claim_id: claimId,
      p_factor_id: factor.factor_id,
      p_qr_code: factor.qr_code,
      p_secret: factor.secret,
    });
    if (error) fail('completeMfaEnrolment', error);
    return (data as MfaEnrolment | null) ?? null;
  }

  async pendingMfaEnrolment(userId: string): Promise<MfaEnrolment | null> {
    const { data, error } = await this.db.rpc('pending_mfa_enrolment', { p_user_id: userId });
    if (error) fail('pendingMfaEnrolment', error);
    return (data as MfaEnrolment | null) ?? null;
  }

  async deleteMfaEnrolment(userId: string): Promise<void> {
    const { error } = await this.db.from('admin_mfa_enrolments').delete().eq('user_id', userId);
    if (error) fail('deleteMfaEnrolment', error);
  }

  async insertAudit(entry: AuditEntry): Promise<void> {
    const { error } = await this.db.from('audit_logs').insert({
      actor_id: entry.actor_id,
      action: entry.action,
      target_type: entry.target_type ?? null,
      target_id: entry.target_id ?? null,
      metadata: entry.metadata ?? {},
      ip: entry.ip ?? null,
    });
    if (error) fail('insertAudit', error);
  }

  async listAudit(q: AuditQuery): Promise<{ items: AuditListItem[]; total: number }> {
    let query = this.db
      .from('audit_logs')
      .select('id, actor_id, action, target_type, target_id, metadata, ip, created_at', {
        count: 'exact',
      });
    if (q.actor_id) query = query.eq('actor_id', q.actor_id);
    if (q.action) query = query.eq('action', q.action);
    if (q.target_type) query = query.eq('target_type', q.target_type);
    if (q.target_id) query = query.eq('target_id', q.target_id);
    if (q.from) query = query.gte('created_at', q.from);
    if (q.to) query = query.lt('created_at', q.to);
    const start = (q.page - 1) * q.page_size;
    const { data, error, count } = await query
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(start, start + q.page_size - 1);
    if (error) fail('listAudit', error);
    const rows = (data ?? []) as AuditRow[];

    // Names for the people on this page, in one read.
    const ids = new Set<string>();
    for (const r of rows) {
      if (r.actor_id) ids.add(r.actor_id);
      if (r.target_type === 'user' && r.target_id && UUID.test(r.target_id)) ids.add(r.target_id);
    }
    const people = new Map<string, { full_name: string | null; email: string | null }>();
    if (ids.size > 0) {
      const names = await this.db
        .from('profiles')
        .select('id, full_name, email')
        .in('id', [...ids]);
      if (names.error) fail('listAudit names', names.error);
      for (const p of names.data as {
        id: string;
        full_name: string | null;
        email: string | null;
      }[])
        people.set(p.id, p);
    }
    return {
      total: count ?? rows.length,
      items: rows.map((r) => {
        const actor = r.actor_id ? people.get(r.actor_id) : undefined;
        const target =
          r.target_type === 'user' && r.target_id ? people.get(r.target_id) : undefined;
        return {
          ...r,
          ip: r.ip === null ? null : String(r.ip),
          actor_name: actor?.full_name ?? null,
          actor_email: actor?.email ?? null,
          target_name: target ? (target.full_name ?? target.email) : null,
        };
      }),
    };
  }

  // ---- Mobile phone sign-in -------------------------------------------------------------
  async findUserIdByPhone(phoneDigits: string): Promise<string | null> {
    const { data, error } = await this.db.rpc('user_id_by_phone', { p_phone: phoneDigits });
    if (error) fail('findUserIdByPhone', error);
    return (data as string | null) ?? null;
  }

  async beginOtpSend(phoneDigits: string, lockKey: string): Promise<OtpSendReservation> {
    const { data, error } = await this.db.rpc('begin_otp_send', {
      p_phone: phoneDigits,
      p_lock_key: lockKey,
      p_resend_seconds: OTP.resendSeconds,
      p_max_per_window: OTP.maxSendsPerWindow,
      p_window_seconds: OTP.sendWindowSeconds,
    });
    if (error) fail('beginOtpSend', error);
    return data as OtpSendReservation;
  }

  async refundOtpSend(phoneDigits: string, sentAt: string, previousSentAt: string | null) {
    const { error } = await this.db.rpc('refund_otp_send', {
      p_phone: phoneDigits,
      p_sent_at: sentAt,
      p_previous_sent_at: previousSentAt,
    });
    if (error) fail('refundOtpSend', error);
  }

  async otpCodeFresh(phoneDigits: string): Promise<boolean> {
    const { data, error } = await this.db.rpc('otp_code_fresh', {
      p_phone: phoneDigits,
      p_valid_seconds: OTP.codeValidSeconds,
    });
    if (error) fail('otpCodeFresh', error);
    return data === true;
  }

  async markPhoneVerified(phoneDigits: string): Promise<boolean> {
    const { data, error } = await this.db.rpc('mark_otp_verified', { p_phone: phoneDigits });
    if (error) fail('markPhoneVerified', error);
    return data === true;
  }

  // ---- Customer onboarding --------------------------------------------------------------
  async saveCustomerOnboarding(
    userId: string,
    profile: CustomerOnboarding,
    address: AddressInput,
  ): Promise<{ profile: Profile; address: Address } | null> {
    const { data, error } = await this.db.rpc('save_customer_onboarding', {
      p_user_id: userId,
      p_full_name: profile.full_name,
      p_email: profile.email,
      p_referral_code: profile.referral_code,
      p_address: address,
    });
    if (error) fail('saveCustomerOnboarding', error);
    return (data as { profile: Profile; address: Address } | null) ?? null;
  }

  // ---- Settings -------------------------------------------------------------------------
  // ---- Partner onboarding and verification ----------------------------------------------
  async getPartner(userId: string): Promise<PartnerRow | null> {
    const { data, error } = await this.db
      .from('partner_profiles')
      .select(PARTNER_COLUMNS)
      .eq('user_id', userId)
      .maybeSingle();
    if (error) fail('getPartner', error);
    return (data as PartnerRow | null) ?? null;
  }

  async phoneVerified(digits: string): Promise<boolean> {
    const { data, error } = await this.db
      .from('otp_attempts')
      .select('verified_at')
      .eq('phone', digits)
      .maybeSingle();
    if (error) fail('phoneVerified', error);
    return Boolean((data as { verified_at: string | null } | null)?.verified_at);
  }

  async switchUnusedRole(userId: string, role: 'customer' | 'partner'): Promise<boolean> {
    const { data, error } = await this.db.rpc('switch_unused_role', {
      p_user_id: userId,
      p_role: role,
    });
    if (error) fail('switchUnusedRole', error);
    return data === true;
  }

  async updatePartner(userId: string, patch: Partial<PartnerRow>): Promise<PartnerRow | null> {
    const { data, error } = await this.db
      .from('partner_profiles')
      .update(patch)
      .eq('user_id', userId)
      .in('status', [...PARTNER_EDITABLE])
      .select(PARTNER_COLUMNS)
      .maybeSingle();
    if (error) fail('updatePartner', error);
    return (data as PartnerRow | null) ?? null;
  }

  async startAadhaar(userId: string, state: string, expiresAt: Date): Promise<boolean> {
    const { data, error } = await this.db
      .from('partner_profiles')
      .update({ aadhaar_state: state, aadhaar_state_expires_at: expiresAt.toISOString() })
      .eq('user_id', userId)
      .in('status', [...PARTNER_EDITABLE])
      .select('user_id');
    if (error) fail('startAadhaar', error);
    return (data ?? []).length > 0;
  }

  async consumeAadhaarState(userId: string, state: string, now: Date): Promise<boolean> {
    const { data, error } = await this.db
      .from('partner_profiles')
      .update({ aadhaar_state: null, aadhaar_state_expires_at: null })
      .eq('user_id', userId)
      .eq('aadhaar_state', state)
      .gt('aadhaar_state_expires_at', now.toISOString())
      .select('user_id');
    if (error) fail('consumeAadhaarState', error);
    return (data ?? []).length > 0;
  }

  async setNameIfMissing(userId: string, fullName: string): Promise<void> {
    const { error } = await this.db
      .from('profiles')
      .update({ full_name: fullName })
      .eq('id', userId)
      .is('full_name', null);
    if (error) fail('setNameIfMissing', error);
  }

  async setPartnerOnline(userId: string, online: boolean): Promise<PartnerRow | null> {
    const { data, error } = await this.db
      .from('partner_profiles')
      .update({ online })
      .eq('user_id', userId)
      .eq('status', 'approved')
      .select(PARTNER_COLUMNS)
      .maybeSingle();
    if (error) fail('setPartnerOnline', error);
    return (data as PartnerRow | null) ?? null;
  }

  async saveSelfie(path: string, photo: Buffer, contentType: string): Promise<void> {
    const { error } = await this.db.storage.from(SELFIES).upload(path, photo, { contentType });
    if (error) fail('saveSelfie', error);
  }

  private async selfiesOf(userId: string): Promise<string[]> {
    const { data, error } = await this.db.storage.from(SELFIES).list(userId, { limit: 1000 });
    if (error) fail('list selfies', error);
    return (data ?? []).map((f) => `${userId}/${f.name}`);
  }

  async selfieExists(path: string): Promise<boolean> {
    return (await this.selfiesOf(path.split('/')[0])).includes(path);
  }

  async deleteOtherSelfies(userId: string, keepPath: string): Promise<void> {
    const old = (await this.selfiesOf(userId)).filter((p) => p !== keepPath);
    if (old.length === 0) return;
    const { error } = await this.db.storage.from(SELFIES).remove(old);
    if (error) fail('deleteOtherSelfies', error);
  }

  async listVerification(query: {
    status?: QueueStatus;
    q?: string;
    page: number;
    page_size: number;
  }): Promise<{ items: VerificationSubject[]; total: number }> {
    const { data, error } = await this.db.rpc('verification_queue', {
      p_status: query.status ?? null,
      p_q: query.q ?? null,
      p_limit: query.page_size,
      p_offset: (query.page - 1) * query.page_size,
    });
    if (error) fail('listVerification', error);
    return data as { items: VerificationSubject[]; total: number };
  }

  async getVerification(userId: string): Promise<VerificationSubject | null> {
    const { data, error } = await this.db.rpc('verification_subject', { p_user_id: userId });
    if (error) fail('getVerification', error);
    return (data as VerificationSubject | null) ?? null;
  }

  async reviewPartner(
    userId: string,
    review: PartnerReview,
    audit: AuditEntry & { actor_id: string },
  ): Promise<PartnerReviewOutcome> {
    const { action, ...input } = review;
    const { data, error } = await this.db.rpc('review_partner', {
      p_user_id: userId,
      p_action: action,
      p_input: input,
      p_audit: auditJson(audit),
    });
    if (error) fail('reviewPartner', error);
    return data as PartnerReviewOutcome;
  }

  async getSetting(key: string): Promise<Setting | null> {
    const { data, error } = await this.db
      .from('settings')
      .select('key, value, updated_by, updated_at')
      .eq('key', key)
      .maybeSingle();
    if (error) fail('getSetting', error);
    return (data as Setting | null) ?? null;
  }

  async putSetting(key: string, value: unknown, updatedBy: string): Promise<Setting> {
    const { data, error } = await this.db
      .from('settings')
      .upsert({ key, value, updated_by: updatedBy, updated_at: new Date().toISOString() })
      .select('key, value, updated_by, updated_at')
      .single();
    if (error) fail('putSetting', error);
    return data as Setting;
  }

  // ---- Staff and roles ------------------------------------------------------------------
  async updateStaffRole(userId: string, role: StaffRole): Promise<StaffMember | null> {
    const { data, error } = await this.db
      .from('staff_members')
      .update({ staff_role: role })
      .eq('user_id', userId)
      .select('user_id, staff_role, created_at')
      .maybeSingle();
    if (error) fail('updateStaffRole', error);
    return (data as StaffMember | null) ?? null;
  }

  async createStaffInvite(input: {
    email: string;
    staff_role: StaffRole;
    token_hash: string;
    invited_by: string;
  }): Promise<CreateInviteOutcome> {
    const { data, error } = await this.db.rpc('create_staff_invite', {
      p_email: input.email,
      p_staff_role: input.staff_role,
      p_token_hash: input.token_hash,
      p_invited_by: input.invited_by,
      p_ttl_hours: INVITE_TTL_HOURS,
    });
    if (error) fail('createStaffInvite', error);
    return data as CreateInviteOutcome;
  }

  async listStaffInvites(): Promise<(StaffInvite & { expired: boolean })[]> {
    const { data, error } = await this.db.rpc('staff_invite_list');
    if (error) fail('listStaffInvites', error);
    return (data ?? []) as (StaffInvite & { expired: boolean })[];
  }

  async revokeStaffInvite(id: string, by: string): Promise<StaffInvite | null> {
    const { data, error } = await this.db.rpc('revoke_staff_invite', { p_id: id, p_by: by });
    if (error) fail('revokeStaffInvite', error);
    return (data as StaffInvite | null) ?? null;
  }

  async findStaffInviteByToken(
    tokenHash: string,
  ): Promise<(StaffInvite & { status: StaffInviteStatus }) | null> {
    const { data, error } = await this.db.rpc('staff_invite_by_token', {
      p_token_hash: tokenHash,
    });
    if (error) fail('findStaffInviteByToken', error);
    return (data as (StaffInvite & { status: StaffInviteStatus }) | null) ?? null;
  }

  async completeStaffInvite(
    inviteId: string,
    userId: string,
    fullName: string,
    audit: AuditEntry & { actor_id: string },
  ) {
    const { data, error } = await this.db.rpc('complete_staff_invite', {
      p_invite_id: inviteId,
      p_user_id: userId,
      p_full_name: fullName,
      p_audit: auditJson(audit),
    });
    if (error) fail('completeStaffInvite', error);
    return data === true;
  }
}
