import { Router } from 'express';
import { z } from 'zod';
import type { AuthGateway } from '../../auth/gateway.js';
import {
  authOf,
  authenticate,
  refreshFailed,
  sessionEnded,
  sessionProblem,
} from '../../auth/middleware.js';
import type { Store } from '../../data/types.js';
import type { Logger } from '../../http/logger.js';
import { sendData, sendNoContent } from '../../http/respond.js';
import { parse } from '../../http/validate.js';
import { partnerView } from '../partner/view.js';
import { parsePhone, partnerOf, requestOtp, verifyOtp } from './otp.js';

export interface AuthRouteDeps {
  store: Store;
  auth: AuthGateway;
  logger: Logger;
  now: () => Date;
  forwardingSecret?: string;
}

const refreshBody = z.object({ refresh_token: z.string().min(1).max(2048) });

const otpBody = z.object({
  phone: z.unknown().optional(),
  role: z
    .enum(['customer', 'partner'], { error: 'Choose customer or partner.' })
    .default('customer'),
  whatsapp_opt_in: z.boolean().default(false),
  referral_code: z
    .string()
    .trim()
    .max(32)
    .optional()
    .transform((v) => v || null),
  preferred_language: z.enum(['en', 'hi']).optional(),
});

const verifyBody = z.object({
  phone: z.unknown().optional(),
  code: z.string().regex(/^\d{6}$/, { error: 'Enter the 6-digit code.' }),
});

/**
 * /api/v1/auth: phone sign-in and session upkeep for the mobile app, so it never calls
 * Supabase itself (it has no Supabase key at all). Contract: API_CONTRACT_M1.md
 * "Mobile auth: phone OTP".
 *
 * Customer and partner sessions have no time limit (only admin sessions do); they are still
 * refused once the person was signed out everywhere.
 */
export function authRouter(deps: AuthRouteDeps): Router {
  const router = Router();
  const { store, auth } = deps;
  const policy = { now: deps.now, sessionMaxMs: Number.POSITIVE_INFINITY };
  const signedIn = authenticate({ ...deps, ...policy });

  /** POST /auth/otp { phone, role?, whatsapp_opt_in?, referral_code? } -> { resend_after_s }. */
  router.post('/otp', async (req, res) => {
    const body = parse(otpBody, req.body ?? {});
    const phone = parsePhone(body.phone);
    sendData(
      res,
      await requestOtp(deps, req, {
        phone,
        role: body.role,
        whatsapp_opt_in: body.whatsapp_opt_in,
        referral_code: body.referral_code,
        preferred_language: body.preferred_language ?? null,
      }),
    );
  });

  /** POST /auth/otp/verify { phone, code } -> { session, user, profile, partner?, is_new_user, next_step }. */
  router.post('/otp/verify', async (req, res) => {
    const raw = (req.body ?? {}) as { phone?: unknown };
    const phone = parsePhone(raw.phone);
    const { code } = parse(verifyBody, req.body);
    sendData(res, await verifyOtp(deps, req, phone, code));
  });

  /** POST /auth/refresh { refresh_token } -> { session } (rotates the refresh token). */
  router.post('/refresh', async (req, res) => {
    const { refresh_token } = parse(refreshBody, req.body);
    const refreshed = await auth.refreshSession(refresh_token);
    if (!refreshed.ok) throw refreshFailed(refreshed);
    const [subject, claims] = await Promise.all([
      store.getAuthSubject(refreshed.userId),
      auth.verifyAccessToken(refreshed.session.access_token),
    ]);
    const problem =
      subject && claims
        ? sessionProblem(policy, claims, subject.sessions_valid_after)
        : 'session_revoked';
    if (problem) {
      await auth.revokeSession(refreshed.session.access_token);
      throw sessionEnded('session_revoked', policy, subject?.sessions_revoked_reason ?? null);
    }
    sendData(res, { session: refreshed.session });
  });

  /** POST /auth/sign-out (bearer) -> 204. Ends this device's session only. */
  router.post('/sign-out', signedIn, async (req, res) => {
    await auth.revokeSession(authOf(req).accessToken);
    sendNoContent(res);
  });

  /** GET /auth/me -> { id, phone, email, profile, partner?, staff_role? }. */
  router.get('/me', signedIn, async (req, res) => {
    const me = authOf(req);
    const staff = me.profile.role === 'admin' ? await store.getStaffMember(me.userId) : null;
    const partner = await partnerOf(store, me.profile);
    sendData(res, {
      id: me.userId,
      phone: me.profile.phone,
      email: me.profile.email,
      profile: me.profile,
      ...(partner ? { partner: partnerView(partner) } : {}),
      ...(staff ? { staff_role: staff.staff_role } : {}),
    });
  });

  return router;
}
