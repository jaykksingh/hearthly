import { Router } from 'express';
import { z } from 'zod';
import type { AuthGateway } from '../../auth/gateway.js';
import { authOf, authenticate, requireRole } from '../../auth/middleware.js';
import type { AddressInput, Store } from '../../data/types.js';
import { errors } from '../../http/errors.js';
import { sendData } from '../../http/respond.js';

export interface OnboardingDeps {
  store: Store;
  auth: AuthGateway;
  now: () => Date;
}

/** Optional text: trimmed; empty or missing becomes null. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => v || null);

const requiredText = (max: number, message: string) =>
  z.string({ error: message }).trim().min(1, { error: message }).max(max);

const isKind = (k: unknown) => k === 'flat' || k === 'house';

/** API_CONTRACT_M1 `AddressInput`. */
export const addressInput = z
  .object({
    kind: z.enum(['flat', 'house'], { error: 'Choose a flat or an independent house.' }),
    label: optionalText(40).transform((v) => v ?? 'Home'),
    society_name: optionalText(120),
    tower: optionalText(40),
    flat_no: optionalText(20),
    house_no: optionalText(40),
    street: optionalText(200),
    area: requiredText(120, 'Enter the area.'),
    city: requiredText(80, 'Enter the city.'),
    pincode: z
      .string({ error: 'Enter a 6-digit pincode.' })
      .trim()
      .regex(/^[1-9][0-9]{5}$/, { error: 'Enter a 6-digit pincode.' }),
    landmark: optionalText(200),
    lat: z
      .number()
      .min(-90)
      .max(90)
      .nullish()
      .transform((v) => v ?? null),
    lng: z
      .number()
      .min(-180)
      .max(180)
      .nullish()
      .transform((v) => v ?? null),
    gate_approval: z.enum(['gate_app', 'call_me', 'guard_desk', 'no_gate'], {
      error: 'Choose how the gate approves visitors.',
    }),
  })
  .superRefine(
    (a, ctx) => {
      if (a.kind === 'flat') {
        if (!a.society_name) {
          ctx.addIssue({ code: 'custom', path: ['society_name'], message: 'Enter the society.' });
        }
        if (!a.flat_no) {
          ctx.addIssue({ code: 'custom', path: ['flat_no'], message: 'Enter the flat number.' });
        }
      } else if (!a.house_no) {
        ctx.addIssue({ code: 'custom', path: ['house_no'], message: 'Enter the house number.' });
      }
    },
    // Also when other fields failed, so every problem is reported in one answer.
    { when: (p) => isKind((p.value as { kind?: unknown } | null)?.kind) },
  )
  .transform((a): AddressInput =>
    // Fields of the other kind are dropped, so switching flat <-> house clears them.
    a.kind === 'flat'
      ? { ...a, house_no: null }
      : { ...a, society_name: null, tower: null, flat_no: null },
  );

const onboardingBody = z.object({
  full_name: requiredText(120, 'Enter your name.'),
  email: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? null : v),
    z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.email({ error: 'Enter a valid email address.' }))
      .nullish()
      .transform((v) => v ?? null),
  ),
  referral_code: z.preprocess(
    (v) => (typeof v === 'string' ? v.trim().toUpperCase() || null : v),
    z
      .string()
      .regex(/^[A-Z0-9-]{1,32}$/, { error: 'Referral codes use letters, digits and dashes.' })
      .nullish()
      .transform((v) => v ?? null),
  ),
  address: addressInput,
});

/** Field errors under `address.<field>` keys, so the app can point at the right input. */
function nestedDetails(body: unknown) {
  const result = onboardingBody.safeParse(body);
  if (result.success) return { ok: true as const, data: result.data };
  const details: Record<string, string[]> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.length ? issue.path.join('.') : '_form';
    (details[key] ??= []).push(issue.message);
  }
  return { ok: false as const, details };
}

/** /api/v1/onboarding (API-AUTH-04, CUS-AUTH-04/05). */
export function onboardingRouter(deps: OnboardingDeps): Router {
  const router = Router();
  const policy = { now: deps.now, sessionMaxMs: Number.POSITIVE_INFINITY };

  /**
   * POST /onboarding/customer { full_name, email?, referral_code?, address } -> 201
   * { profile, address }. Name, email and the default address are saved together (one
   * transaction). Idempotent: calling it again updates the profile and the default address.
   */
  router.post(
    '/customer',
    authenticate({ ...deps, ...policy }),
    requireRole('customer'),
    async (req, res) => {
      const parsed = nestedDetails(req.body);
      if (!parsed.ok) throw errors.validation(parsed.details);
      const { full_name, email, referral_code, address } = parsed.data;
      const saved = await deps.store.saveCustomerOnboarding(
        authOf(req).userId,
        { full_name, email, referral_code },
        address,
      );
      if (!saved) throw errors.forbidden();
      sendData(res, saved, 201);
    },
  );

  return router;
}
