import { createApp } from '../../src/app.js';
import { pepperPassword } from '../../src/auth/passwords.js';
import type { StaffRole } from '../../src/data/types.js';
import { silentLogger, type Logger } from '../../src/http/logger.js';
import type { Providers } from '../../src/providers/index.js';
import { createStubProviders } from '../../src/providers/stub.js';
import { MemoryAuth } from './memoryAuth.js';
import { MemoryStore } from './memoryStore.js';

export const ADMIN_ORIGIN = 'http://localhost:3000';
export const FORWARDING_SECRET = 'test-forwarding-secret-0123456789';
export const PEPPER = 'test-password-pepper-0123456789abcdef';
/** What Supabase Auth stores for a password set through this API (or the set-password script). */
export const peppered = (password: string) => pepperPassword(PEPPER, password);

/** App wired to in-memory fakes, with a controllable clock. */
export function createTestApp(
  opts: {
    sessionHours?: number;
    legacyPasswordFallback?: boolean;
    requestsPerMinute?: number;
    userRequestsPerMinute?: number;
    sessionEventsCheckMs?: number;
    /** null: ADMIN_APP_URL missing in production (invites unavailable). */
    adminAppUrl?: string | null;
    /** A real logger (default silent). */
    logger?: Logger;
    /** Replaces the email provider (default: captures into `emails`). */
    email?: Providers['email'];
  } = {},
) {
  let current = new Date('2026-11-12T10:00:00.000Z');
  const now = () => new Date(current);
  const clock = {
    now,
    advance(ms: number) {
      current = new Date(current.getTime() + ms);
    },
  };
  const store = new MemoryStore(now);
  const auth = new MemoryAuth(now);
  store.mfaEnrolled = (id) =>
    auth.users.get(id)?.factors.some((f) => f.status === 'verified') ?? false;
  store.onRevokeSessions = (id) => auth.revokeAllSessions(id);
  store.storedPassword = (email) => {
    const user = [...auth.users.values()].find((u) => u.email === email);
    return user ? { userId: user.id, password: user.password } : null;
  };
  store.accountByPhone = (digits) =>
    [...auth.users.values()].find((u) => u.phone === `+${digits}`)?.id ?? null;
  store.accountByEmail = (email) =>
    [...auth.users.values()].find((u) => u.email === email.toLowerCase())?.id ?? null;
  // The signup trigger (handle_new_user): every new auth user gets a profile. The role comes
  // from the metadata but only customer or partner are accepted.
  auth.onUserCreated = (user, metadata) => {
    const role = metadata.role === 'partner' ? 'partner' : 'customer';
    const lang = metadata.preferred_language === 'hi' ? 'hi' : 'en';
    store.addProfile({
      id: user.id,
      role,
      phone: user.phone,
      email: user.email,
      full_name: typeof metadata.full_name === 'string' ? metadata.full_name : null,
      preferred_language: lang,
    });
    if (role === 'partner') {
      const code = String(metadata.referral_code ?? '').toUpperCase();
      store.addPartner(user.id, {
        referral_code: /^[A-Z0-9-]{1,32}$/.test(code) ? code : null,
      });
    }
  };
  // ON DELETE CASCADE from auth.users to profiles, staff_members and addresses.
  auth.onUserDeleted = (id) => {
    store.profiles.delete(id);
    store.staff.delete(id);
    store.addresses.delete(id);
    store.partners.delete(id);
  };
  /** Emails the API sent (the stub only logs them; tests read invite links here). */
  const emails: { to: string; subject: string; text: string }[] = [];
  const mail = { fail: false };
  /** SMS to workers (the stub never logs the text). */
  const texts: { to: string; message: string }[] = [];
  const smsProvider = { fail: false };
  const providers: Providers = {
    ...createStubProviders(opts.logger ?? silentLogger),
    sms: {
      async send(to, message) {
        if (smsProvider.fail) throw new Error('sms provider down (fake)');
        texts.push({ to, message });
      },
    },
    email: opts.email ?? {
      deliverable: true,
      async send(m: { to: string; subject: string; text: string }) {
        if (mail.fail) throw new Error('email provider down (fake)');
        emails.push(m);
      },
    },
  };
  const app = createApp({
    store,
    auth,
    providers,
    logger: opts.logger ?? silentLogger,
    enrolmentPollMs: 0,
    now,
    sessionMaxMs: (opts.sessionHours ?? 12) * 3_600_000,
    forwardingSecret: FORWARDING_SECRET,
    passwordPepper: PEPPER,
    legacyPasswordFallback: opts.legacyPasswordFallback ?? true,
    requestsPerMinute: opts.requestsPerMinute,
    userRequestsPerMinute: opts.userRequestsPerMinute,
    sessionEventsCheckMs: opts.sessionEventsCheckMs,
    adminAppUrl: opts.adminAppUrl === undefined ? ADMIN_ORIGIN : opts.adminAppUrl,
    corsOrigins: [ADMIN_ORIGIN],
    trustProxy: false,
    jsonBodyLimit: '100kb',
  });

  /** The code the fake authenticator accepts for a factor. */
  const codeFor = (userId: string) =>
    auth.users
      .get(userId)
      ?.factors.find((f) => f.status === 'unverified' || f.status === 'verified')?.code ?? '';

  /**
   * Creates an auth user + profile (+ staff row for admins). The password is stored peppered,
   * as this API stores it; `legacyPassword` stores it plain (set in the Supabase dashboard).
   */
  function addUser(opts: {
    email: string;
    password?: string;
    legacyPassword?: boolean;
    role?: 'customer' | 'partner' | 'admin';
    staffRole?: StaffRole | null;
    fullName?: string;
  }) {
    const password = opts.password ?? 'Correct#Pass1';
    const user = auth.addUser(opts.email, opts.legacyPassword ? password : peppered(password));
    const role = opts.role ?? 'admin';
    store.addProfile({ id: user.id, role, email: user.email, full_name: opts.fullName ?? null });
    const staffRole =
      opts.staffRole === undefined ? (role === 'admin' ? 'super_admin' : null) : opts.staffRole;
    if (staffRole) store.addStaff(user.id, staffRole);
    return {
      id: user.id,
      email: user.email,
      aal1: () => auth.issueToken(user.id, 'aal1'),
      aal2: () => auth.issueToken(user.id, 'aal2'),
    };
  }

  /** A customer (or partner) account with a phone, as if created by POST /auth/otp. */
  function addPhoneUser(
    phone: string,
    opts: { role?: 'customer' | 'partner' | 'admin'; fullName?: string } = {},
  ) {
    const user = auth.addUser('', '');
    user.phone = phone;
    store.addProfile({
      id: user.id,
      role: opts.role ?? 'customer',
      phone,
      full_name: opts.fullName ?? null,
    });
    if (opts.role === 'partner') store.addPartner(user.id);
    return user.id;
  }

  return {
    app,
    store,
    auth,
    clock,
    addUser,
    addPhoneUser,
    codeFor,
    emails,
    mail,
    texts,
    smsProvider,
    providers,
  };
}
