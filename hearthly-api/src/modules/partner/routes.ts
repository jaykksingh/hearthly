import { Router, type Request, type RequestHandler } from 'express';
import multer from 'multer';
import { z } from 'zod';
import type { AuthGateway } from '../../auth/gateway.js';
import { authOf, authenticate, requireRole } from '../../auth/middleware.js';
import {
  PARTNER_EDITABLE,
  RATE_LIMITS,
  TRADES,
  type PartnerRow,
  type Store,
} from '../../data/types.js';
import { AppError, ErrorCode, errors } from '../../http/errors.js';
import type { Logger } from '../../http/logger.js';
import { sendData } from '../../http/respond.js';
import { parse } from '../../http/validate.js';
import { ProviderError, type Providers } from '../../providers/types.js';
import { partnerView } from './view.js';

export interface PartnerDeps {
  store: Store;
  auth: AuthGateway;
  providers: Providers;
  logger: Logger;
  now: () => Date;
}

/** A DigiLocker visit must finish within this time. */
const AADHAAR_STATE_MINUTES = 30;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

const tradeBody = z.object({
  trade: z.enum(TRADES, { error: 'Choose your work.' }),
  experience_years: z
    .number({ error: 'Choose your experience.' })
    .int()
    .min(0)
    .max(50, { error: 'Experience is at most 50 years.' }),
  work_area: z
    .string({ error: 'Enter your work area.' })
    .trim()
    .min(1, { error: 'Enter your work area.' })
    .max(120),
  referral_code: z.preprocess(
    (v) => (typeof v === 'string' ? v.trim().toUpperCase() || null : v),
    z
      .string()
      .regex(/^[A-Z0-9-]{1,32}$/, { error: 'Referral codes use letters, digits and dashes.' })
      .nullish(),
  ),
});
const aadhaarBody = z.object({
  state: z.string().min(1).max(500),
  code: z.string().min(1).max(2000),
});
const selfieBody = z.object({ path: z.string().min(1).max(200) });
const consentBody = z.object({
  consent: z.literal(true, { error: 'Police verification needs your consent.' }),
});
const upiBody = z.object({ upi_id: z.unknown().optional() });
const onlineBody = z.object({ online: z.boolean({ error: 'Send online: true or false.' }) });

const UPI_ID = /^[a-z0-9._-]{2,64}@[a-z][a-z0-9]{1,63}$/i;

/** Case, spacing and punctuation differ between Aadhaar and bank records. */
const comparableName = (name: string) =>
  name
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();

/** The type from the file's first bytes; the name and declared type prove nothing. */
function imageType(photo: Buffer): 'image/jpeg' | 'image/png' | null {
  if (photo.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return photo.subarray(0, 8).equals(png) ? 'image/png' : null;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PHOTO_BYTES, files: 1, fields: 5, parts: 6 },
}).single('photo');

const receivePhoto: RequestHandler = (req, res, next) => {
  upload(req, res, (err: unknown) => {
    if (!err) return next();
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      return next(new AppError(413, ErrorCode.PAYLOAD_TOO_LARGE, 'The photo is larger than 5 MB.'));
    }
    next(errors.validation({ photo: ['Send one photo in the "photo" field.'] }));
  });
};

const notEditable = () =>
  new AppError(
    409,
    ErrorCode.PARTNER_NOT_EDITABLE,
    'Your application has been sent, so it cannot be changed now.',
  );

const aadhaarRequired = () =>
  new AppError(409, ErrorCode.AADHAAR_REQUIRED, 'Complete the Aadhaar check first.');

const kycFailed = () =>
  new AppError(400, ErrorCode.KYC_FAILED, 'The Aadhaar check did not complete. Try again.');

/** What is still needed before the application can be sent. */
function missingFor(p: PartnerRow): string[] {
  return [
    !p.trade || p.experience_years === null || !p.work_area ? 'trade' : null,
    p.aadhaar_status !== 'passed' ? 'aadhaar' : null,
    p.selfie_status !== 'passed' ? 'selfie' : null,
    // After a failed police check the worker has to agree to a new one.
    !p.police_consent_at || p.police_status === 'failed' ? 'police_consent' : null,
    // A name mismatch may be sent: staff see it in the queue (name_mismatch).
    !p.upi_id ? 'upi' : null,
  ].filter((m) => m !== null);
}

/**
 * /api/v1/partner (API-AUTH-05/06/07, PAR-ONB, PAR-KYC): a worker's own application.
 *
 * It can be changed while `draft` or `not_approved` (fix and send again). The store repeats
 * that condition in every update, so a change racing with "submit" cannot slip in.
 */
export function partnerRouter(deps: PartnerDeps): Router {
  const router = Router();
  const { store, providers } = deps;
  const policy = { now: deps.now, sessionMaxMs: Number.POSITIVE_INFINITY };
  router.use(authenticate({ ...deps, ...policy }), requireRole('partner'));

  const own = async (req: Request): Promise<PartnerRow> => {
    const row = await store.getPartner(authOf(req).userId);
    if (!row) throw new Error('partner account has no partner profile');
    return row;
  };
  const editable = async (req: Request) => {
    const row = await own(req);
    if (!PARTNER_EDITABLE.includes(row.status)) throw notEditable();
    return row;
  };
  const change = async (row: PartnerRow, patch: Parameters<Store['updatePartner']>[1]) => {
    const saved = await store.updatePartner(row.user_id, patch);
    if (!saved) throw notEditable();
    return saved;
  };
  /** Each check is a paid vendor call, so they are limited per person. */
  const limitChecks = async (userId: string, kind: 'aadhaar' | 'photo' | 'selfie' | 'upi') => {
    const { limit, windowSeconds } = RATE_LIMITS.kycChecks;
    const r = await store.hitRateLimit(`kyc-${kind}:${userId}`, limit, windowSeconds);
    if (!r.allowed) {
      throw errors.rateLimited(r.retry_after_s, 'Too many tries. Please try again later.', {
        limit,
        window_s: windowSeconds,
        counts: 'attempts',
      });
    }
  };

  router.get('/me', async (req, res) => {
    sendData(res, partnerView(await own(req)));
  });

  router.put('/onboarding/trade', async (req, res) => {
    const body = parse(tradeBody, req.body);
    const row = await editable(req);
    const saved = await change(row, {
      trade: body.trade,
      experience_years: body.experience_years,
      work_area: body.work_area,
      // Left out: the code given at sign-up stays.
      ...(body.referral_code === undefined ? {} : { referral_code: body.referral_code }),
      // The skill test is for a trade, so another trade needs its own.
      ...(row.trade && row.trade !== body.trade
        ? { skill_test_status: 'not_started' as const }
        : {}),
    });
    sendData(res, partnerView(saved));
  });

  router.post('/kyc/aadhaar/start', async (req, res) => {
    const row = await editable(req);
    await limitChecks(row.user_id, 'aadhaar');
    const started = await providers.digilocker.start(row.user_id);
    const expires = new Date(deps.now().getTime() + AADHAAR_STATE_MINUTES * 60_000);
    if (!(await store.startAadhaar(row.user_id, started.state, expires))) throw notEditable();
    sendData(res, started);
  });

  router.post('/kyc/aadhaar/complete', async (req, res) => {
    const { state, code } = parse(aadhaarBody, req.body);
    const row = await editable(req);
    // Single use and tied to this person: nobody can attach another person's result.
    if (!(await store.consumeAadhaarState(row.user_id, state, deps.now()))) throw kycFailed();
    let result;
    try {
      result = await providers.digilocker.complete({
        state,
        code,
        profileName: authOf(req).profile.full_name,
      });
    } catch (e) {
      if (!(e instanceof ProviderError && e.reason === 'kyc_failed')) throw e;
      // A check that already passed stays passed; this attempt changed nothing.
      if (row.aadhaar_status !== 'passed') await change(row, { aadhaar_status: 'failed' });
      throw kycFailed();
    }
    const otherPerson =
      row.aadhaar_status === 'passed' &&
      (row.aadhaar_last4 !== result.aadhaar_last4 ||
        comparableName(row.kyc_name ?? '') !== comparableName(result.name));
    const saved = await change(row, {
      kyc_name: result.name,
      aadhaar_last4: result.aadhaar_last4,
      aadhaar_reference: result.reference,
      aadhaar_status: 'passed',
      // The other checks were made against the previous identity.
      ...(otherPerson
        ? {
            selfie_status: 'not_started' as const,
            selfie_path: null,
            police_consent_at: null,
            police_status: 'not_started' as const,
            upi_id: null,
            upi_name: null,
            upi_status: 'not_started' as const,
          }
        : {}),
    });
    await store.setNameIfMissing(row.user_id, result.name);
    sendData(res, partnerView(saved));
  });

  router.post(
    '/kyc/selfie/photo',
    // Before the upload is read, so a refused request costs nothing.
    async (req, _res, next) => {
      const row = await editable(req);
      if (row.aadhaar_status !== 'passed') throw aadhaarRequired();
      await limitChecks(row.user_id, 'photo');
      next();
    },
    receivePhoto,
    async (req, res) => {
      const photo = req.file?.buffer;
      const type = photo && imageType(photo);
      if (!photo || !type) {
        throw errors.validation({ photo: ['Send a JPEG or PNG photo.'] });
      }
      const ext = type === 'image/png' ? 'png' : 'jpg';
      const path = `${authOf(req).userId}/selfie-${deps.now().getTime()}.${ext}`;
      await store.saveSelfie(path, photo, type);
      sendData(res, { path }, 201);
    },
  );

  router.post('/kyc/selfie', async (req, res) => {
    const { path } = parse(selfieBody, req.body);
    const row = await editable(req);
    if (row.aadhaar_status !== 'passed') throw aadhaarRequired();
    const [owner, file, ...rest] = path.split('/');
    if (owner !== row.user_id || !file || rest.length > 0 || !(await store.selfieExists(path))) {
      throw errors.validation({ path: ['Upload the photo first.'] });
    }
    await limitChecks(row.user_id, 'selfie');
    const match = await providers.faceMatch.compare({ selfiePath: path, userId: row.user_id });
    const saved = await change(row, {
      selfie_path: path,
      selfie_status: match === 'matched' ? 'passed' : 'failed',
    });
    // Only the photo that was checked is kept (privacy). A leftover is not worth an error.
    await store.deleteOtherSelfies(row.user_id, path).catch((e: unknown) =>
      deps.logger.error('could not delete old selfies', {
        request_id: req.id,
        error: String(e),
      }),
    );
    sendData(res, partnerView(saved));
  });

  router.post('/kyc/police-consent', async (req, res) => {
    parse(consentBody, req.body);
    const row = await editable(req);
    sendData(
      res,
      partnerView(
        await change(row, {
          police_consent_at: deps.now().toISOString(),
          police_status: row.police_status === 'passed' ? 'passed' : 'pending',
        }),
      ),
    );
  });

  router.put('/upi', async (req, res) => {
    const raw = parse(upiBody, req.body).upi_id;
    const upiId = typeof raw === 'string' ? raw.trim() : '';
    if (!UPI_ID.test(upiId)) {
      throw new AppError(400, ErrorCode.UPI_INVALID, 'Enter a valid UPI ID, like name@bank.', {
        upi_id: ['Enter a valid UPI ID, like name@bank.'],
      });
    }
    const row = await editable(req);
    if (row.aadhaar_status !== 'passed' || !row.kyc_name) throw aadhaarRequired();
    await limitChecks(row.user_id, 'upi');
    const { name } = await providers.upi.resolveName({ upiId, kycName: row.kyc_name });
    const matches = comparableName(name) === comparableName(row.kyc_name);
    const saved = await change(row, {
      upi_id: upiId,
      upi_name: name,
      upi_status: matches ? 'passed' : 'failed',
    });
    if (!matches) {
      throw new AppError(
        409,
        ErrorCode.UPI_NAME_MISMATCH,
        'The name on this UPI ID does not match your Aadhaar name.',
        { upi_name: name },
      );
    }
    sendData(res, partnerView(saved));
  });

  router.post('/onboarding/submit', async (req, res) => {
    const row = await own(req);
    // A repeated tap or a retry after a lost answer: it is already in.
    if (row.status === 'under_review') return sendData(res, partnerView(row));
    if (!PARTNER_EDITABLE.includes(row.status)) throw notEditable();
    const missing = missingFor(row);
    if (missing.length > 0) {
      throw new AppError(400, ErrorCode.ONBOARDING_INCOMPLETE, 'Some steps are not finished yet.', {
        missing,
      });
    }
    const saved = await change(row, {
      status: 'under_review',
      submitted_at: deps.now().toISOString(),
      review_reason: null,
    });
    sendData(res, partnerView(saved));
  });

  router.post('/online', async (req, res) => {
    const { online } = parse(onlineBody, req.body);
    const saved = await store.setPartnerOnline(authOf(req).userId, online);
    if (!saved) {
      throw new AppError(
        403,
        ErrorCode.PARTNER_NOT_APPROVED,
        'You can go online once your application is approved.',
      );
    }
    sendData(res, partnerView(saved));
  });

  return router;
}
