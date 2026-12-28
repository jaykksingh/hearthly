import { randomUUID } from 'node:crypto';
import type {
  Aal,
  AuthGateway,
  CreateUserResult,
  CreatedTotpFactor,
  PasswordSignInResult,
  RefreshResult,
  SendOtpResult,
  TokenClaims,
  TotpFactor,
  TotpVerifyResult,
  VerifyOtpResult,
} from '../../src/auth/gateway.js';

interface FakeFactor extends TotpFactor {
  /** The code this factor accepts (stands in for the authenticator app). */
  code: string;
}

interface FakeUser {
  id: string;
  email: string;
  /** E.164, for phone accounts. */
  phone?: string;
  password: string;
  factors: FakeFactor[];
  metadata?: Record<string, unknown>;
}

/** In-memory Supabase Auth: opaque tokens mapped to claims. */
export class MemoryAuth implements AuthGateway {
  readonly users = new Map<string, FakeUser>();
  private readonly tokens = new Map<string, TokenClaims>();
  private readonly refreshTokens = new Map<
    string,
    { userId: string; aal: Aal; sessionStartedAt: number }
  >();
  readonly revoked: string[] = [];
  /** Number of factors created through enrolTotp (to prove enrolment is idempotent). */
  enrolCalls = 0;
  /** Set to make the next verifyTotp call report a Supabase rate limit. */
  rateLimitNextVerify = false;
  /** Set to make the next signInWithPassword call report a Supabase rate limit. */
  rateLimitNextSignIn = false;
  /** Set to make the next call report Supabase Auth as unreachable (5xx / network). */
  unavailableNextSignIn = false;
  unavailableNextVerify = false;
  /** Sign-ins that reached this fake (to count what got past the lockout). */
  signInCalls = 0;
  /** Optional delay for signInWithPassword (to overlap parallel requests). */
  signInDelayMs = 0;
  /** Set to make the next refreshSession answer this failure (Supabase 429 / outage). */
  nextRefreshFailure: Exclude<RefreshResult, { ok: true }> | null = null;
  /** Set to make the next verifyAccessToken throw (Supabase Auth unreachable). */
  verifyThrowsNext: Error | null = null;
  /** Phone codes sent (E.164 -> the code the fake SMS carried). */
  readonly phoneCodes = new Map<string, string>();
  /** Every phone a code was sent to, in order. */
  readonly smsSent: string[] = [];
  /** The code the next send carries (stands in for the SMS). */
  nextPhoneCode = '123456';
  /** Set to make the next sendPhoneOtp / verifyPhoneOtp fail this way. */
  nextSendFailure: Exclude<SendOtpResult, { ok: true }> | null = null;
  nextVerifyFailure: Exclude<VerifyOtpResult, { ok: true } | { reason: 'invalid_code' }> | null =
    null;
  /** Phone verifications that reached this fake (to count what got past the lockout). */
  verifyOtpCalls = 0;
  /** Wired by the harness: the signup trigger (a profile for every new auth user). */
  onUserCreated: (
    user: { id: string; email: string | null; phone: string | null },
    metadata: Record<string, unknown>,
  ) => void = () => {};
  /** Wired by the harness: deleting an auth user cascades to the profile and staff row. */
  onUserDeleted: (userId: string) => void = () => {};

  constructor(private readonly now: () => Date) {}

  // ---- test helpers -------------------------------------------------------------------
  addUser(email: string, password: string, id: string = randomUUID()): FakeUser {
    const user = { id, email: email.toLowerCase(), password, factors: [] };
    this.users.set(id, user);
    return user;
  }

  /**
   * Issues an access token as if the user had signed in (aal1) or passed TOTP (aal2).
   * JWT-shaped like Supabase's (clients read `aal` and `amr` from it), but only valid while
   * it is in this fake's table. `sessionStartedAt` is the sign-in time (amr).
   */
  issueToken(userId: string, aal: Aal = 'aal2', sessionStartedAt = this.now().getTime()): string {
    const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const payload = {
      sub: userId,
      aal,
      role: 'authenticated',
      email: this.users.get(userId)?.email,
      amr: [{ method: 'password', timestamp: Math.floor(sessionStartedAt / 1000) }],
      exp: Math.floor(this.now().getTime() / 1000) + 3600,
      jti: randomUUID(),
    };
    const token = `${b64({ alg: 'none', typ: 'JWT' })}.${b64(payload)}.fake`;
    this.tokens.set(token, {
      userId,
      email: this.users.get(userId)?.email ?? null,
      aal,
      sessionStartedAt: Math.floor(sessionStartedAt / 1000) * 1000,
      expiresAt: payload.exp * 1000,
    });
    return token;
  }

  /** Like deleting the user's rows in auth.sessions: refresh tokens stop working. */
  revokeAllSessions(userId: string) {
    for (const [rt, e] of this.refreshTokens)
      if (e.userId === userId) this.refreshTokens.delete(rt);
  }

  addFactor(userId: string, status: TotpFactor['status'] = 'verified'): FakeFactor {
    const factor = { id: randomUUID(), status, code: '246810' };
    this.users.get(userId)!.factors.push(factor);
    return factor;
  }

  isActive(token: string): boolean {
    return this.tokens.has(token);
  }

  private session(userId: string, aal: Aal, sessionStartedAt = this.now().getTime()) {
    const refresh = `refresh-${randomUUID()}`;
    this.refreshTokens.set(refresh, { userId, aal, sessionStartedAt });
    return {
      access_token: this.issueToken(userId, aal, sessionStartedAt),
      refresh_token: refresh,
      expires_at: new Date(this.now().getTime() + 3600_000).toISOString(),
    };
  }

  // ---- AuthGateway ----------------------------------------------------------------------
  async verifyAccessToken(token: string) {
    if (this.verifyThrowsNext) {
      const e = this.verifyThrowsNext;
      this.verifyThrowsNext = null;
      throw e;
    }
    return this.tokens.get(token) ?? null;
  }

  async signInWithPassword(email: string, password: string): Promise<PasswordSignInResult> {
    this.signInCalls++;
    if (this.signInDelayMs) await new Promise((r) => setTimeout(r, this.signInDelayMs));
    if (this.unavailableNextSignIn) {
      this.unavailableNextSignIn = false;
      return { ok: false, reason: 'unavailable' };
    }
    if (this.rateLimitNextSignIn) {
      this.rateLimitNextSignIn = false;
      return { ok: false, reason: 'rate_limited', retryAfterS: 42 };
    }
    const user = [...this.users.values()].find((u) => u.email === email);
    if (!user || user.password !== password) return { ok: false, reason: 'invalid_credentials' };
    return { ok: true, userId: user.id, session: this.session(user.id, 'aal1') };
  }

  async refreshSession(refreshToken: string): Promise<RefreshResult> {
    if (this.nextRefreshFailure) {
      const failure = this.nextRefreshFailure;
      this.nextRefreshFailure = null;
      return failure;
    }
    const entry = this.refreshTokens.get(refreshToken);
    if (!entry) return { ok: false, reason: 'invalid' };
    this.refreshTokens.delete(refreshToken); // rotation
    return {
      ok: true,
      userId: entry.userId,
      session: this.session(entry.userId, entry.aal, entry.sessionStartedAt),
    };
  }

  // ---- Phone sign-in and accounts -------------------------------------------------------
  private byPhone(phone: string) {
    return [...this.users.values()].find((u) => u.phone === phone);
  }

  async sendPhoneOtp(phone: string): Promise<SendOtpResult> {
    if (this.nextSendFailure) {
      const failure = this.nextSendFailure;
      this.nextSendFailure = null;
      return failure;
    }
    // Like create_user: false — no account, no code.
    if (!this.byPhone(phone)) return { ok: false, reason: 'send_failed' };
    this.phoneCodes.set(phone, this.nextPhoneCode);
    this.smsSent.push(phone);
    return { ok: true };
  }

  async verifyPhoneOtp(phone: string, code: string): Promise<VerifyOtpResult> {
    this.verifyOtpCalls++;
    if (this.nextVerifyFailure) {
      const failure = this.nextVerifyFailure;
      this.nextVerifyFailure = null;
      return failure;
    }
    const user = this.byPhone(phone);
    if (!user || this.phoneCodes.get(phone) !== code) return { ok: false, reason: 'invalid_code' };
    this.phoneCodes.delete(phone); // a code works once
    return { ok: true, userId: user.id, session: this.session(user.id, 'aal1') };
  }

  async createPhoneUser(
    phone: string,
    metadata: Record<string, unknown>,
  ): Promise<CreateUserResult> {
    if (this.byPhone(phone)) return { ok: false, reason: 'exists' };
    const user: FakeUser = {
      id: randomUUID(),
      email: '',
      phone,
      password: '',
      factors: [],
      metadata,
    };
    this.users.set(user.id, user);
    this.onUserCreated({ id: user.id, email: null, phone }, metadata);
    return { ok: true, userId: user.id };
  }

  async createEmailUser(
    email: string,
    password: string,
    metadata: Record<string, unknown>,
  ): Promise<CreateUserResult> {
    const e = email.toLowerCase();
    if ([...this.users.values()].some((u) => u.email === e)) return { ok: false, reason: 'exists' };
    const user: FakeUser = { id: randomUUID(), email: e, password, factors: [], metadata };
    this.users.set(user.id, user);
    this.onUserCreated({ id: user.id, email: e, phone: null }, metadata);
    return { ok: true, userId: user.id };
  }

  readonly deletedUsers: string[] = [];
  async deleteUser(userId: string) {
    this.users.delete(userId);
    this.revokeAllSessions(userId);
    this.deletedUsers.push(userId);
    this.onUserDeleted(userId);
  }

  async revokeSession(accessToken: string) {
    this.tokens.delete(accessToken);
    this.revoked.push(accessToken);
  }

  /**
   * Passwords stored through setPassword (to prove legacy passwords get peppered). Like
   * Supabase Auth, a new password ends every session the person has.
   */
  readonly passwordsSet: { userId: string; password: string }[] = [];
  async setPassword(userId: string, password: string) {
    const user = this.users.get(userId);
    if (!user) throw new Error('fake setPassword: no such user');
    user.password = password;
    this.passwordsSet.push({ userId, password });
    for (const [token, claims] of this.tokens) {
      if (claims.userId === userId) this.tokens.delete(token);
    }
    this.revokeAllSessions(userId);
  }

  async listTotpFactors(userId: string) {
    return (this.users.get(userId)?.factors ?? []).map(({ id, status }) => ({ id, status }));
  }

  async deleteFactor(userId: string, factorId: string) {
    const user = this.users.get(userId);
    if (user) user.factors = user.factors.filter((f) => f.id !== factorId);
  }

  async enrolTotp(accessToken: string): Promise<CreatedTotpFactor> {
    const claims = this.tokens.get(accessToken);
    if (!claims) throw new Error('fake enrolTotp: invalid token');
    this.enrolCalls++;
    const factor = this.addFactor(claims.userId, 'unverified');
    return {
      factor_id: factor.id,
      qr_code: `data:image/svg+xml;utf-8,<svg>${factor.id}</svg>`,
      secret: `SECRET${this.enrolCalls}`,
    };
  }

  async verifyTotp(accessToken: string, factorId: string, code: string): Promise<TotpVerifyResult> {
    const claims = this.tokens.get(accessToken);
    if (!claims) throw new Error('fake verifyTotp: invalid token');
    if (this.unavailableNextVerify) {
      this.unavailableNextVerify = false;
      return { ok: false, reason: 'unavailable' };
    }
    if (this.rateLimitNextVerify) {
      this.rateLimitNextVerify = false;
      return { ok: false, reason: 'rate_limited', retryAfterS: 30 };
    }
    const factor = this.users.get(claims.userId)?.factors.find((f) => f.id === factorId);
    if (!factor) throw new Error('fake verifyTotp: no such factor');
    if (factor.code !== code) return { ok: false, reason: 'invalid_code' };
    factor.status = 'verified';
    return { ok: true, session: this.session(claims.userId, 'aal2', claims.sessionStartedAt) };
  }
}

/** The `aal` claim of a token issued by MemoryAuth. */
export function aalOf(token: string): string | undefined {
  try {
    return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).aal;
  } catch {
    return undefined;
  }
}
