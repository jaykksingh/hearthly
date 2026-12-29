import { Router } from 'express';
import { z } from 'zod';
import { AuditAction, writeAudit } from '../../audit/audit.js';
import type { AuthGateway } from '../../auth/gateway.js';
import type { PasswordPolicy } from '../../auth/passwords.js';
import {
  authOf,
  authenticate,
  refreshFailed,
  requireAal2,
  requireArea,
  requireRole,
  requireStaff,
  sessionEnded,
  sessionHours,
  sessionProblem,
  staffRoleOf,
  type SessionPolicy,
} from '../../auth/middleware.js';
import type { Store } from '../../data/types.js';
import type { Providers } from '../../providers/index.js';
import { AppError, ErrorCode, errors } from '../../http/errors.js';
import type { Logger } from '../../http/logger.js';
import { sendData, sendNoContent } from '../../http/respond.js';
import { parse } from '../../http/validate.js';
import { accessFor, landingFor } from './access.js';
import { lockKey } from './lockKeys.js';
import { enrolMfa, mfaStatus, verifyMfa } from './mfa.js';
import { SessionEvents } from './sessionEvents.js';
import { signIn } from './signIn.js';
import { registerInviteRoutes, registerStaffRoutes, twoStepPolicy } from './staff.js';
import { registerVerificationRoutes } from './verification.js';

export interface AdminDeps extends SessionPolicy, PasswordPolicy {
  store: Store;
  auth: AuthGateway;
  logger: Logger;
  providers: Providers;
  /** The admin console's public URL (staff invite links); null: invites are unavailable. */
  adminAppUrl: string | null;
  enrolmentPollMs?: number;
  forwardingSecret?: string;
  /** Session event streams: database re-check interval (default 5 s). */
  sessionEventsCheckMs?: number;
}

const signInBody = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: 'Enter a valid email address.' })),
  password: z.string().min(1, { error: 'Enter your password.' }).max(256),
});

const verifyBody = z.object({
  code: z.string().regex(/^\d{6}$/, { error: 'Enter the 6-digit code.' }),
});

const refreshBody = z.object({ refresh_token: z.string().min(1).max(2048) });

const userIdParams = z.object({ userId: z.uuid({ error: 'Not a valid user id.' }) });

/** Empty query values (a cleared filter) count as absent. */
const blankAsAbsent = (v: unknown) => (v === '' ? undefined : v);

/** GET /admin/audit-logs filters (ADM-AUD-01). `from` is inclusive, `to` exclusive. */
const auditQuery = z.object({
  actor_id: z.preprocess(blankAsAbsent, z.uuid({ error: 'Not a valid user id.' }).optional()),
  action: z.preprocess(
    blankAsAbsent,
    z
      .string()
      .regex(/^[a-z0-9_.]{1,100}$/)
      .optional(),
  ),
  target_type: z.preprocess(
    blankAsAbsent,
    z
      .string()
      .regex(/^[a-z0-9_]{1,50}$/)
      .optional(),
  ),
  target_id: z.preprocess(blankAsAbsent, z.string().min(1).max(200).optional()),
  from: z.preprocess(blankAsAbsent, z.iso.datetime({ offset: true }).optional()),
  to: z.preprocess(blankAsAbsent, z.iso.datetime({ offset: true }).optional()),
  page: z.preprocess(blankAsAbsent, z.coerce.number().int().min(1).max(100_000).default(1)),
  page_size: z.preprocess(blankAsAbsent, z.coerce.number().int().min(1).max(100).default(20)),
});

/** /api/v1/admin: admin auth (API-AUTH-08, ADM-AUTH) and the staff M1 slice (ADM-AUTH-04). */
export function adminRouter(deps: AdminDeps): Router {
  const router = Router();
  const { store, auth } = deps;
  const signedIn = authenticate(deps);
  /** Admin with a staff role; the two-step code may still be pending (aal1). */
  const adminAal1 = [signedIn, requireRole('admin'), requireStaff(deps)];
  const events = new SessionEvents({ ...deps, checkMs: deps.sessionEventsCheckMs });

  // ---- Public ---------------------------------------------------------------------------
  router.post('/auth/sign-in', async (req, res) => {
    const body = parse(signInBody, req.body);
    sendData(res, await signIn(deps, req, body));
  });

  /**
   * New session from a refresh token. Refused (and the new session revoked) when the person
   * is no longer admin staff, when the session is older than the 12-hour limit (refreshing
   * never extends it), or when they were signed out everywhere since it started.
   */
  router.post('/auth/refresh', async (req, res) => {
    const { refresh_token } = parse(refreshBody, req.body);
    const refreshed = await auth.refreshSession(refresh_token);
    if (!refreshed.ok) throw refreshFailed(refreshed);
    const revoke = () => auth.revokeSession(refreshed.session.access_token);
    const [subject, staff, claims] = await Promise.all([
      store.getAuthSubject(refreshed.userId),
      store.getStaffMember(refreshed.userId),
      auth.verifyAccessToken(refreshed.session.access_token),
    ]);
    if (subject?.profile.role !== 'admin' || !staff) {
      await revoke();
      throw new AppError(403, ErrorCode.NOT_ADMIN, 'This account does not have admin access.');
    }
    const problem = claims
      ? sessionProblem(deps, claims, subject.sessions_valid_after)
      : 'session_revoked';
    if (problem) {
      await revoke();
      throw sessionEnded(problem, deps, subject.sessions_revoked_reason);
    }
    sendData(res, { session: refreshed.session });
  });

  // The invite link's page: the invited person has no account yet (staff.ts).
  registerInviteRoutes(router, deps);

  // ---- Signed in, two-step pending or done ----------------------------------------------
  /**
   * Sign-out ends every session of the person, on every device (sign out everywhere): any
   * other open console gets `session_revoked` (`revoked_because: signed_out`) on its session
   * event stream straight away and signs out too.
   *
   * Any signed-in user may sign out, including someone whose admin access was removed
   * (otherwise a revoked staff member could never clear their session). The sessions are
   * always revoked; a failed audit write is logged but never keeps someone signed in.
   */
  router.post('/auth/sign-out', signedIn, async (req, res) => {
    const me = authOf(req);
    try {
      await writeAudit(deps, req, {
        actor_id: me.userId,
        action: AuditAction.signOut,
        target_type: 'user',
        target_id: me.userId,
        metadata: { aal: me.aal, everywhere: true },
      });
    } catch (e) {
      deps.logger.error('sign-out audit failed; signing out anyway', {
        request_id: req.id,
        error: String(e),
      });
    }
    await store.revokeUserSessions(me.userId, 'signed_out');
    await auth.revokeSession(me.accessToken);
    events.nudge(me.userId);
    sendNoContent(res);
  });

  /** Server-Sent Events: tells an open console when its session ends (see sessionEvents.ts). */
  router.get(
    '/auth/session/events',
    signedIn,
    requireRole('admin'),
    requireStaff(deps),
    requireAal2,
    (req, res) => {
      events.open(res, authOf(req));
    },
  );

  router.get('/auth/mfa', ...adminAal1, async (req, res) => {
    sendData(res, await mfaStatus(deps, authOf(req)));
  });

  router.post('/auth/mfa/enrol', ...adminAal1, async (req, res) => {
    sendData(res, await enrolMfa(deps, authOf(req)));
  });

  router.post('/auth/mfa/verify', ...adminAal1, async (req, res) => {
    const { code } = parse(verifyBody, req.body);
    const me = authOf(req);
    sendData(res, await verifyMfa(deps, req, { ...me, staffRole: staffRoleOf(req) }, code));
  });

  // ---- Everything else needs the two-step code (aal2), enforced on the server ----------
  router.use(...adminAal1, requireAal2);

  router.get('/me', (req, res) => {
    const role = staffRoleOf(req);
    const me = authOf(req);
    sendData(res, {
      profile: me.profile,
      staff_role: role,
      landing: landingFor(role),
      access: accessFor(role),
      // When this session ends (sign-in + limit), so the console can sign out on time
      // without asking the API again.
      session: {
        started_at: new Date(me.sessionStartedAt).toISOString(),
        ends_at: new Date(me.sessionStartedAt + deps.sessionMaxMs).toISOString(),
        max_hours: sessionHours(deps),
      },
    });
  });

  router.get('/staff', requireArea('staff'), async (_req, res) => {
    // One query (profile fields and MFA state together), not one Auth call per person.
    const [rows, policy] = await Promise.all([store.listStaff(), twoStepPolicy(store)]);
    sendData(res, {
      items: rows.map((row) => ({
        user_id: row.user_id,
        full_name: row.full_name,
        email: row.email,
        staff_role: row.staff_role,
        mfa_enrolled: row.mfa_enrolled,
        created_at: row.created_at,
        // The two-step deadline (ADM-STF-04), for people who have not set it up yet.
        mfa_required_by: row.mfa_enrolled ? null : policy.required_by,
      })),
    });
  });

  /**
   * Lost phone (ADM-AUTH-04): removes the person's authenticators and signs them out
   * everywhere, so whoever has the phone or an open session cannot carry on. They enrol a
   * new authenticator at their next sign-in.
   *
   * The same rules as the admin console, enforced here: nobody resets their own two-step
   * sign-in, and there must be an authenticator to reset.
   *
   * Audit trail, in the order things happen: admin.staff.mfa_reset (the request, written
   * first: a reset that cannot be recorded does not happen), then
   * admin.staff.mfa_factors_removed, then admin.sign_out (last, after the sessions are gone).
   */
  router.post('/staff/:userId/mfa-reset', requireArea('staff'), async (req, res) => {
    const { userId } = parse(userIdParams, req.params);
    const actorId = authOf(req).userId;
    if (userId === actorId) {
      throw new AppError(
        403,
        ErrorCode.CANNOT_RESET_OWN_MFA,
        'You cannot reset your own two-step sign-in. Ask another super admin.',
      );
    }
    const member = await store.getStaffMember(userId);
    if (!member) throw errors.notFound('Staff member not found.');
    const factors = await auth.listTotpFactors(userId);
    if (!factors.some((f) => f.status === 'verified')) {
      throw new AppError(
        409,
        ErrorCode.MFA_NOT_ENROLLED,
        'This person has no authenticator set up, so there is nothing to reset.',
      );
    }
    const entry = (action: string, metadata: Record<string, unknown>) =>
      writeAudit(deps, req, {
        actor_id: actorId,
        action,
        target_type: 'user',
        target_id: userId,
        metadata: { staff_role: member.staff_role, by_staff_role: staffRoleOf(req), ...metadata },
      });

    await entry(AuditAction.staffMfaReset, { factors_to_remove: factors.length });

    for (const factor of factors) await auth.deleteFactor(userId, factor.id);
    await store.deleteMfaEnrolment(userId);
    await store.clearAttempts(lockKey.totp(userId));
    await entry(AuditAction.staffMfaFactorsRemoved, { factors_removed: factors.length });

    await store.revokeUserSessions(userId, 'mfa_reset');
    events.nudge(userId);
    await entry(AuditAction.signOut, { reason: 'mfa_reset', everywhere: true });

    sendNoContent(res);
  });

  // Invites and role changes (ADM-STF-02/03).
  registerStaffRoutes(router, deps, events);

  // The verification queue (ADM-VER).
  registerVerificationRoutes(router, deps);

  /**
   * GET /admin/audit-logs?actor_id=&action=&target_type=&target_id=&from=&to=&page=&page_size=
   * (ADM-AUD-01). Newest first, with the actor's and (for user targets) the target's name.
   * Entries are insert-only; nothing here can change them.
   */
  router.get('/audit-logs', requireArea('audit-log'), async (req, res) => {
    const q = parse(auditQuery, req.query);
    if (q.from && q.to && Date.parse(q.from) >= Date.parse(q.to)) {
      throw errors.validation({ to: ['"to" must be after "from".'] });
    }
    const { items, total } = await store.listAudit(q);
    sendData(res, { items, total, page: q.page, page_size: q.page_size });
  });

  return router;
}
