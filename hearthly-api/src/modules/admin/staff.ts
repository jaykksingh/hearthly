import { createHash, randomBytes } from 'node:crypto';
import type { Router } from 'express';
import { z } from 'zod';
import { AuditAction, clientOf, writeAudit } from '../../audit/audit.js';
import type { AuthGateway } from '../../auth/gateway.js';
import { authOf, requireArea, staffRoleOf } from '../../auth/middleware.js';
import { pepperPassword } from '../../auth/passwords.js';
import {
  RATE_LIMITS,
  STAFF_MFA_REQUIRED_BY,
  STAFF_ROLES,
  type StaffInvite,
  type StaffInviteStatus,
  type StaffRole,
  type Store,
} from '../../data/types.js';
import { AppError, ErrorCode, errors } from '../../http/errors.js';
import type { Logger } from '../../http/logger.js';
import { sendData, sendNoContent } from '../../http/respond.js';
import { parse } from '../../http/validate.js';
import type { Providers } from '../../providers/index.js';
import { hitIpLimit } from '../auth/otp.js';
import type { SessionEvents } from './sessionEvents.js';

export interface StaffDeps {
  store: Store;
  now: () => Date;
  auth: AuthGateway;
  logger: Logger;
  providers: Providers;
  forwardingSecret?: string;
  passwordPepper: string;
  /** The admin console's public URL for invite links; null: invites are unavailable. */
  adminAppUrl: string | null;
}

/** What staff see for each role (PRD 10.4 calls super_admin "Admin"). */
export const ROLE_LABEL: Record<StaffRole, string> = {
  super_admin: 'Admin',
  ops: 'Ops',
  verification: 'Verification',
  finance: 'Finance',
  support: 'Support',
};

const staffRole = z.enum(STAFF_ROLES as [StaffRole, ...StaffRole[]], {
  error: 'Choose a staff role.',
});

const userIdParams = z.object({ userId: z.uuid({ error: 'Not a valid user id.' }) });
const inviteIdParams = z.object({ id: z.uuid({ error: 'Not a valid invite id.' }) });

const inviteBody = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: 'Enter a valid email address.' }).max(254)),
  staff_role: staffRole,
});

const roleBody = z.object({ staff_role: staffRole });

/** The token in an invite link: 32 random bytes (base64url, 43 characters). */
const tokenSchema = z
  .string({ error: 'This invite link is not complete.' })
  .regex(/^[A-Za-z0-9_-]{43}$/, { error: 'This invite link is not complete.' });

const lookupBody = z.object({ token: tokenSchema });

/** Invited staff choose their own password; the same rules apply as for any admin account. */
export const PASSWORD_MIN_LENGTH = 12;

const acceptBody = z.object({
  token: tokenSchema,
  full_name: z
    .string({ error: 'Enter your name.' })
    .trim()
    .min(1, { error: 'Enter your name.' })
    .max(120),
  password: z
    .string({ error: 'Choose a password.' })
    .min(PASSWORD_MIN_LENGTH, {
      error: `Use at least ${PASSWORD_MIN_LENGTH} characters.`,
    })
    .max(256),
});

const twoStepBody = z.object({
  required_by: z.union([z.iso.date({ error: 'Use a date like 2026-12-01.' }), z.null()]),
});

/** The stored deadline, or null (none set, or removed). */
const requiredByOf = (value: unknown): string | null => {
  const v = (value as { required_by?: unknown } | null)?.required_by;
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
};

/** Today in India (the deadline is an IST calendar day). */
const istToday = (now: Date) =>
  new Date(now.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10);

/**
 * The two-step deadline (ADM-STF-04): staff who have not set up two-step sign-in are flagged
 * with it. Every staff member must set it up before using the console anyway (the API
 * requires the two-step code on every admin route), so it is a target date, not a switch.
 */
export async function twoStepPolicy(store: Store) {
  const row = await store.getSetting(STAFF_MFA_REQUIRED_BY);
  const by = row?.updated_by ? await store.getProfile(row.updated_by) : null;
  return {
    required_by: requiredByOf(row?.value),
    updated_at: row?.updated_at ?? null,
    updated_by: row?.updated_by ?? null,
    updated_by_name: by ? (by.full_name ?? by.email) : null,
  };
}

const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex');

const inviteInvalid = (status: StaffInviteStatus | 'not_found') =>
  new AppError(
    404,
    ErrorCode.INVITE_INVALID,
    status === 'expired'
      ? 'This invite has expired. Ask a super admin to invite you again.'
      : status === 'accepted'
        ? 'This invite was already used. Sign in with your email and password.'
        : 'This invite link is not valid any more. Ask a super admin for a new one.',
    { status },
  );

function inviteEmail(invite: StaffInvite, link: string) {
  const by = invite.invited_by_name ? `${invite.invited_by_name} invited you` : 'You are invited';
  const until = new Date(invite.expires_at).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  return {
    to: invite.email,
    subject: 'Your invite to Hearthly Admin',
    text: [
      `${by} to Hearthly Admin as ${ROLE_LABEL[invite.staff_role]}.`,
      '',
      `Set your name and password here. The link works once and expires on ${until} (IST):`,
      link,
      '',
      'After that you sign in with your email and password, and set up an authenticator app for two-step sign-in.',
      'If you did not expect this email, you can ignore it.',
    ].join('\n'),
  };
}

/**
 * Staff and roles (ADM-STF-02, ADM-STF-03), super_admin only (the `staff` area). Registered
 * after the aal2 gate in adminRouter.
 *
 * Every change is written to audit_logs before (or, for invites, together with) the change,
 * so there is no unaudited change:
 * - admin.staff.invited / admin.staff.invite_revoked (target staff_invite)
 * - admin.staff.role_changed { from, to }, then admin.sign_out { reason: role_changed }
 *   (target user): a new role signs the person out everywhere, so their console reloads
 *   with the new access list instead of showing areas the API now refuses.
 */
export function registerStaffRoutes(router: Router, deps: StaffDeps, events: SessionEvents) {
  const { store, providers, logger } = deps;
  const staffOnly = requireArea('staff');

  /** GET /admin/staff/two-step-policy -> { required_by, updated_at, updated_by, updated_by_name }. */
  router.get('/staff/two-step-policy', staffOnly, async (_req, res) => {
    sendData(res, await twoStepPolicy(store));
  });

  /**
   * PUT /admin/staff/two-step-policy { required_by: "YYYY-MM-DD" | null }. A new date must be
   * today or later (IST); null removes the deadline. Audited first
   * (admin.staff.two_step_deadline_changed, from/to); the same value changes nothing.
   */
  router.put('/staff/two-step-policy', staffOnly, async (req, res) => {
    const { required_by } = parse(twoStepBody, req.body);
    if (required_by && required_by < istToday(deps.now())) {
      throw errors.validation({ required_by: ['Choose today or a later date.'] });
    }
    const current = await twoStepPolicy(store);
    if (current.required_by === required_by) {
      sendData(res, current);
      return;
    }
    const me = authOf(req);
    await writeAudit(deps, req, {
      actor_id: me.userId,
      action: AuditAction.staffTwoStepDeadlineChanged,
      target_type: 'settings',
      target_id: STAFF_MFA_REQUIRED_BY,
      metadata: { from: current.required_by, to: required_by, by_staff_role: staffRoleOf(req) },
    });
    await store.putSetting(STAFF_MFA_REQUIRED_BY, { required_by }, me.userId);
    sendData(res, await twoStepPolicy(store));
  });

  router.get('/staff/invites', staffOnly, async (_req, res) => {
    sendData(res, { items: await store.listStaffInvites() });
  });

  /**
   * POST /admin/staff/invites { email, staff_role } -> 201 StaffInvite. Emails a one-time link
   * (`<ADMIN_APP_URL>/invite#token=...`; the fragment never reaches any server log).
   */
  router.post('/staff/invites', staffOnly, async (req, res) => {
    const body = parse(inviteBody, req.body);
    if (!deps.adminAppUrl) {
      throw new AppError(
        503,
        ErrorCode.INVITES_UNAVAILABLE,
        'Invites are not set up on this server yet (ADMIN_APP_URL is missing).',
      );
    }
    if (!providers.email.deliverable) {
      // The link would reach nobody (and is never written to a log instead).
      throw new AppError(
        503,
        ErrorCode.INVITES_UNAVAILABLE,
        'Invites are not set up on this server yet: no email delivery (SMTP_URL is missing).',
      );
    }
    const me = authOf(req);
    const token = randomBytes(32).toString('base64url');
    const outcome = await store.createStaffInvite({
      email: body.email,
      staff_role: body.staff_role,
      token_hash: tokenHash(token),
      invited_by: me.userId,
    });
    if (outcome.outcome === 'already_staff') {
      throw new AppError(409, ErrorCode.ALREADY_STAFF, 'This person is already a staff member.');
    }
    if (outcome.outcome === 'email_in_use') {
      throw new AppError(
        409,
        ErrorCode.EMAIL_IN_USE,
        'This email already belongs to a Hearthly account that is not staff. Use another email.',
      );
    }
    if (outcome.outcome === 'pending') {
      throw new AppError(
        409,
        ErrorCode.INVITE_PENDING,
        'This email already has a pending invite. Revoke it first to send a new one.',
        { invite_id: outcome.invite.id, expires_at: outcome.invite.expires_at },
      );
    }
    const invite = outcome.invite;
    const undo = () =>
      store.revokeStaffInvite(invite.id, me.userId).catch((e: unknown) =>
        logger.error('could not withdraw an invite after a failure', {
          request_id: req.id,
          error: String(e),
        }),
      );

    try {
      await writeAudit(deps, req, {
        actor_id: me.userId,
        action: AuditAction.staffInvited,
        target_type: 'staff_invite',
        target_id: invite.id,
        metadata: {
          email: invite.email,
          staff_role: invite.staff_role,
          by_staff_role: staffRoleOf(req),
          expires_at: invite.expires_at,
          ...(outcome.replaced_id ? { replaced_invite_id: outcome.replaced_id } : {}),
        },
      });
    } catch (e) {
      await undo(); // no invite without its audit entry
      throw e;
    }

    try {
      await providers.email.send(inviteEmail(invite, `${deps.adminAppUrl}/invite#token=${token}`));
    } catch (e) {
      logger.error('invite email failed', { request_id: req.id, error: String(e) });
      await undo();
      await writeAudit(deps, req, {
        actor_id: me.userId,
        action: AuditAction.staffInviteRevoked,
        target_type: 'staff_invite',
        target_id: invite.id,
        metadata: { email: invite.email, reason: 'email_failed' },
      }).catch(() => {});
      throw new AppError(
        502,
        ErrorCode.INVITE_SEND_FAILED,
        'We could not send the invite email. Try again.',
      );
    }
    sendData(res, invite, 201);
  });

  /** DELETE /admin/staff/invites/:id -> 204. The link stops working at once. */
  router.delete('/staff/invites/:id', staffOnly, async (req, res) => {
    const { id } = parse(inviteIdParams, req.params);
    const me = authOf(req);
    const open = (await store.listStaffInvites()).find((i) => i.id === id);
    if (!open) throw errors.notFound('There is no open invite with this id.');
    // Written first: a revoke that cannot be recorded does not happen.
    await writeAudit(deps, req, {
      actor_id: me.userId,
      action: AuditAction.staffInviteRevoked,
      target_type: 'staff_invite',
      target_id: id,
      metadata: { email: open.email, staff_role: open.staff_role, by_staff_role: staffRoleOf(req) },
    });
    const revoked = await store.revokeStaffInvite(id, me.userId);
    if (!revoked) throw errors.notFound('There is no open invite with this id.');
    sendNoContent(res);
  });

  /**
   * PATCH /admin/staff/:userId { staff_role } -> { user_id, staff_role, created_at }.
   * Nobody changes their own role (so there is always at least one super admin: the one
   * making the change). The person is signed out everywhere, like after an MFA reset.
   */
  router.patch('/staff/:userId', staffOnly, async (req, res) => {
    const { userId } = parse(userIdParams, req.params);
    const { staff_role } = parse(roleBody, req.body);
    const me = authOf(req);
    if (userId === me.userId) {
      throw new AppError(
        403,
        ErrorCode.CANNOT_CHANGE_OWN_ROLE,
        'You cannot change your own role. Ask another super admin.',
      );
    }
    const member = await store.getStaffMember(userId);
    if (!member) throw errors.notFound('Staff member not found.');
    if (member.staff_role === staff_role) {
      sendData(res, member); // nothing to change, nothing to record
      return;
    }
    const entry = (action: string, metadata: Record<string, unknown>) =>
      writeAudit(deps, req, {
        actor_id: me.userId,
        action,
        target_type: 'user',
        target_id: userId,
        metadata: { by_staff_role: staffRoleOf(req), ...metadata },
      });

    await entry(AuditAction.staffRoleChanged, { from: member.staff_role, to: staff_role });
    const updated = await store.updateStaffRole(userId, staff_role);
    if (!updated) throw errors.notFound('Staff member not found.');
    await store.revokeUserSessions(userId, 'role_changed');
    events.nudge(userId);
    await entry(AuditAction.signOut, { reason: 'role_changed', everywhere: true });
    sendData(res, updated);
  });
}

/**
 * The invite link's page in the admin console (public: the person has no account yet).
 * Both calls are limited per client IP; the token itself is 256 random bits.
 */
export function registerInviteRoutes(router: Router, deps: StaffDeps) {
  const { store, auth, logger } = deps;

  /** POST /admin/auth/invite/lookup { token } -> { email, staff_role, expires_at, invited_by_name }. */
  router.post('/auth/invite/lookup', async (req, res) => {
    const { token } = parse(lookupBody, req.body);
    await hitIpLimit(deps, req, 'invite-ip', RATE_LIMITS.inviteChecks);
    const invite = await store.findStaffInviteByToken(tokenHash(token));
    if (!invite || invite.status !== 'pending') throw inviteInvalid(invite?.status ?? 'not_found');
    sendData(res, {
      email: invite.email,
      staff_role: invite.staff_role,
      expires_at: invite.expires_at,
      invited_by_name: invite.invited_by_name,
    });
  });

  /**
   * POST /admin/auth/invite/accept { token, full_name, password } -> 201 { email, staff_role }.
   * Creates the account (email confirmed, password peppered like every admin password), then
   * in one transaction makes it staff and writes admin.staff.invite_accepted. If that does
   * not happen the new account is deleted again. No session is issued: the person signs in
   * next, which also asks them to set up an authenticator.
   */
  router.post('/auth/invite/accept', async (req, res) => {
    const body = parse(acceptBody, req.body);
    await hitIpLimit(deps, req, 'invite-ip', RATE_LIMITS.inviteChecks);
    const invite = await store.findStaffInviteByToken(tokenHash(body.token));
    if (!invite || invite.status !== 'pending') throw inviteInvalid(invite?.status ?? 'not_found');

    const created = await auth.createEmailUser(
      invite.email,
      pepperPassword(deps.passwordPepper, body.password),
      { full_name: body.full_name },
    );
    if (!created.ok) {
      throw new AppError(
        409,
        ErrorCode.EMAIL_IN_USE,
        'An account with this email already exists. Ask a super admin for help.',
      );
    }

    const { ip, user_agent } = clientOf(req, deps.forwardingSecret);
    let done = false;
    try {
      done = await store.completeStaffInvite(invite.id, created.userId, body.full_name, {
        actor_id: created.userId,
        action: AuditAction.staffInviteAccepted,
        target_type: 'staff_invite',
        target_id: invite.id,
        ip,
        metadata: {
          email: invite.email,
          staff_role: invite.staff_role,
          invited_by: invite.invited_by,
          user_agent,
          request_id: req.id,
        },
      });
    } finally {
      if (!done) {
        await auth.deleteUser(created.userId).catch((e: unknown) =>
          logger.error('could not delete the account of an unfinished invite', {
            request_id: req.id,
            error: String(e),
          }),
        );
      }
    }
    if (!done) throw inviteInvalid('revoked');
    sendData(res, { email: invite.email, staff_role: invite.staff_role }, 201);
  });
}
