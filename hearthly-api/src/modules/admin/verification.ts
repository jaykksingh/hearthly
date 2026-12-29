import type { Request, Router } from 'express';
import { z } from 'zod';
import { AuditAction, auditEntry } from '../../audit/audit.js';
import { authOf, requireArea, staffRoleOf } from '../../auth/middleware.js';
import {
  CHECK_STATUSES,
  QUEUE_STATUSES,
  type CheckStatus,
  type PartnerReview,
  type VerificationSubject,
} from '../../data/types.js';
import { AppError, ErrorCode, errors } from '../../http/errors.js';
import { sendData } from '../../http/respond.js';
import { parse } from '../../http/validate.js';
import { partnerView } from '../partner/view.js';
import type { AdminDeps } from './routes.js';

const blankAsAbsent = (v: unknown) => (v === '' ? undefined : v);
const userIdParams = z.object({ userId: z.uuid({ error: 'Not a valid user id.' }) });

const queueQuery = z.object({
  status: z.preprocess(blankAsAbsent, z.enum(QUEUE_STATUSES).optional()),
  q: z.preprocess(
    (v) => (typeof v === 'string' ? v.trim() || undefined : v),
    z.string().max(100).optional(),
  ),
  page: z.preprocess(blankAsAbsent, z.coerce.number().int().min(1).max(100_000).default(1)),
  page_size: z.preprocess(blankAsAbsent, z.coerce.number().int().min(1).max(100).default(20)),
});

const rejectBody = z.object({
  reason: z
    .string({ error: 'Write the reason.' })
    .trim()
    .min(1, { error: 'Write the reason.' })
    .max(500),
});
const DOCUMENTS = {
  aadhaar: { en: 'your Aadhaar', hi: 'आपका आधार' },
  selfie: { en: 'a new selfie', hi: 'एक नई सेल्फ़ी' },
  upi: { en: 'your UPI ID', hi: 'आपकी UPI ID' },
  police_form: { en: 'your police verification form', hi: 'आपका पुलिस सत्यापन फ़ॉर्म' },
  other: { en: 'one more document', hi: 'एक और दस्तावेज़' },
} as const;
const documentBody = z.object({
  document: z.enum(['aadhaar', 'selfie', 'upi', 'police_form', 'other'], {
    error: 'Choose a document.',
  }),
  note: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => v || undefined),
});
const checkStatus = z.enum(CHECK_STATUSES).optional();
const checksBody = z
  .object({ police: checkStatus, skill_test: checkStatus })
  .refine((b) => b.police !== undefined || b.skill_test !== undefined, {
    error: 'Send police or skill_test.',
  });

const checksOf = (s: VerificationSubject): Record<string, CheckStatus> => ({
  phone_otp: s.phone_verified ? 'passed' : 'not_started',
  aadhaar_ekyc: s.partner.aadhaar_status,
  photo_match: s.partner.selfie_status,
  upi_name: s.partner.upi_status,
  police: s.partner.police_status,
  skill_test: s.partner.skill_test_status,
});

const nameOf = (s: VerificationSubject) => s.full_name ?? s.partner.kyc_name;

const listItem = (s: VerificationSubject) => ({
  user_id: s.partner.user_id,
  full_name: nameOf(s),
  phone: s.phone,
  trade: s.partner.trade,
  queue_status: s.queue_status,
  waiting_since: s.partner.submitted_at,
  checks: checksOf(s),
});

function detail(s: VerificationSubject) {
  const { partner } = s;
  // A short phrase: the console shows it in the button, "Approve (waiting for …)".
  const blocked =
    partner.status !== 'under_review'
      ? 'no longer under review'
      : partner.police_status !== 'passed'
        ? 'waiting for police verification'
        : null;
  return {
    partner: { ...partnerView(partner), full_name: nameOf(s), phone: s.phone },
    checks: checksOf(s),
    can_approve: blocked === null,
    ...(blocked ? { approve_blocked_reason: blocked } : {}),
    helper_only_until_skill_test: partner.skill_test_status !== 'passed',
  };
}

/** /admin/verification (ADM-VER): super_admin and verification staff, after two-step. */
export function registerVerificationRoutes(router: Router, deps: AdminDeps) {
  const { store } = deps;
  const area = requireArea('verification');
  const idOf = (req: Request) => parse(userIdParams, req.params).userId;

  const load = async (userId: string) => {
    const subject = await store.getVerification(userId);
    if (!subject) throw errors.notFound('Application not found.');
    return subject;
  };

  /** Applies the action and writes its audit entry in one transaction, or throws. */
  const act = async (
    req: Request,
    userId: string,
    review: PartnerReview,
    action: string,
    metadata: Record<string, unknown> = {},
  ) => {
    const outcome = await store.reviewPartner(
      userId,
      review,
      auditEntry(deps, req, {
        actor_id: authOf(req).userId,
        action,
        target_type: 'user',
        target_id: userId,
        metadata: { by_staff_role: staffRoleOf(req), ...metadata },
      }),
    );
    if (outcome === 'not_found') throw errors.notFound('Application not found.');
    if (outcome === 'not_under_review') {
      throw new AppError(
        409,
        ErrorCode.NOT_UNDER_REVIEW,
        'This application is no longer under review. Reload to see its current state.',
      );
    }
    if (outcome === 'police_not_passed') {
      throw new AppError(
        409,
        ErrorCode.APPROVAL_BLOCKED,
        'Police verification has not passed yet, so this worker cannot be approved.',
      );
    }
  };

  /** True when the message went out. Never logs the text or the number. */
  const sms = async (req: Request, userId: string, text: (hi: boolean) => string) => {
    try {
      const profile = await store.getProfile(userId);
      if (!profile?.phone) throw new Error('worker has no phone number');
      await deps.providers.sms.send(profile.phone, text(profile.preferred_language === 'hi'));
      return true;
    } catch (e) {
      deps.logger.error('worker sms failed', {
        request_id: req.id,
        error: e instanceof Error ? e.name : 'unknown',
      });
      return false;
    }
  };

  router.get('/verification', area, async (req, res) => {
    const q = parse(queueQuery, req.query);
    const { items, total } = await store.listVerification(q);
    sendData(res, { items: items.map(listItem), total, page: q.page, page_size: q.page_size });
  });

  router.get('/verification/:userId', area, async (req, res) => {
    sendData(res, detail(await load(idOf(req))));
  });

  router.post('/verification/:userId/approve', area, async (req, res) => {
    const userId = idOf(req);
    await act(req, userId, { action: 'approve' }, AuditAction.verificationApproved);
    // The decision stands even if the message fails; the app shows it too.
    await sms(req, userId, (hi) =>
      hi
        ? 'Hearthly: बधाई हो! आपका आवेदन मंज़ूर हो गया है। ऐप खोलें और काम पाने के लिए ऑनलाइन जाएँ।'
        : 'Hearthly: Your application is approved. Open the app and go online to get work.',
    );
    sendData(res, detail(await load(userId)));
  });

  router.post('/verification/:userId/reject', area, async (req, res) => {
    const userId = idOf(req);
    const { reason } = parse(rejectBody, req.body);
    await act(req, userId, { action: 'reject', reason }, AuditAction.verificationRejected, {
      reason,
    });
    await sms(req, userId, (hi) =>
      hi
        ? `Hearthly: आपका आवेदन अभी मंज़ूर नहीं हुआ। कारण: ${reason} ऐप खोलकर इसे ठीक करें और फिर भेजें।`
        : `Hearthly: Your application is not approved yet. Reason: ${reason} Open the app to fix it and send it again.`,
    );
    sendData(res, detail(await load(userId)));
  });

  router.post('/verification/:userId/request-document', area, async (req, res) => {
    const userId = idOf(req);
    const { document, note } = parse(documentBody, req.body);
    await act(req, userId, { action: 'record' }, AuditAction.verificationDocumentRequested, {
      document,
      ...(note ? { note } : {}),
    });
    const sent = await sms(req, userId, (hi) => {
      const what = DOCUMENTS[document][hi ? 'hi' : 'en'];
      const text = hi
        ? `Hearthly: आवेदन की जाँच के लिए हमें ${what} चाहिए।`
        : `Hearthly: To check your application we need ${what}.`;
      return note ? `${text} ${note}` : text;
    });
    // Here the message is the whole point, so a failure must not look like success.
    if (!sent) {
      throw new AppError(
        502,
        ErrorCode.SMS_SEND_FAILED,
        'The SMS could not be sent. Try again, or call the worker.',
      );
    }
    sendData(res, { ok: true });
  });

  router.post('/verification/:userId/chase-police', area, async (req, res) => {
    await act(req, idOf(req), { action: 'record' }, AuditAction.verificationPoliceChased);
    sendData(res, { ok: true });
  });

  router.patch('/verification/:userId/checks', area, async (req, res) => {
    const userId = idOf(req);
    const changes = parse(checksBody, req.body);
    await act(
      req,
      userId,
      { action: 'checks', ...changes },
      AuditAction.verificationChecksUpdated,
      { to: changes },
    );
    sendData(res, detail(await load(userId)));
  });
}
