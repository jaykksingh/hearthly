import { randomUUID } from 'node:crypto';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { safeEqual } from '../audit/audit.js';
import { AppError, ErrorCode, errors } from './errors.js';
import type { Logger } from './logger.js';

declare global {
  // Express request augmentation (request id). Auth context lives in src/auth/middleware.ts.
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      id: string;
    }
  }
}

const REQUEST_ID = /^[A-Za-z0-9._:-]{8,128}$/;

/** Reuses a sane incoming X-Request-Id (from a proxy) or creates one, and echoes it back. */
export const requestId: RequestHandler = (req, res, next) => {
  const incoming = req.get('x-request-id');
  req.id = incoming && REQUEST_ID.test(incoming) ? incoming : randomUUID();
  res.setHeader('X-Request-Id', req.id);
  next();
};

/**
 * The admin console sends X-Client-Forwarding-Secret with every call. A value that does not
 * match this API's CLIENT_FORWARDING_SECRET is a misconfiguration (or a forgery), never
 * something to ignore quietly: ignored, every staff request would count as coming from the
 * console's own server, so audit logs would show its IP and all staff would share one set of
 * per-IP limits. Such requests are refused with 500 CONFIG_ERROR and logged. Requests
 * without the header (the mobile app, health checks) are not affected.
 */
export function forwardingSecretCheck(secret: string | undefined, logger: Logger): RequestHandler {
  return (req, _res, next) => {
    const sent = req.get('x-client-forwarding-secret');
    if (sent === undefined || (secret && safeEqual(sent, secret))) return next();
    logger.error('refused a forwarded request: X-Client-Forwarding-Secret does not match', {
      request_id: req.id,
      configured: !!secret,
    });
    next(
      new AppError(
        500,
        ErrorCode.CONFIG_ERROR,
        'The admin console and the API are not configured with the same CLIENT_FORWARDING_SECRET. Set the same value on both.',
      ),
    );
  };
}

/** Conservative headers for a JSON-only API. */
export const securityHeaders: RequestHandler = (_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
  res.setHeader('Cache-Control', 'no-store');
  next();
};

/** CORS for the browser clients (admin console). Mobile apps are not subject to CORS. */
export function cors(allowedOrigins: string[]): RequestHandler {
  const allowed = new Set(allowedOrigins);
  return (req, res, next) => {
    const origin = req.get('origin');
    if (origin && allowed.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Expose-Headers', 'X-Request-Id');
      if (req.method === 'OPTIONS') {
        res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
        res.setHeader(
          'Access-Control-Allow-Headers',
          'Authorization,Content-Type,Accept,X-Request-Id',
        );
        res.setHeader('Access-Control-Max-Age', '600');
        res.status(204).end();
        return;
      }
    }
    next();
  };
}

/** One log line per request with status and duration. Never logs bodies or tokens. */
export function requestLogger(logger: Logger): RequestHandler {
  return (req, res, next) => {
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      logger.info('request', {
        request_id: req.id,
        method: req.method,
        path: req.originalUrl.split('?')[0],
        status: res.statusCode,
        duration_ms: Number((process.hrtime.bigint() - start) / 1_000_000n),
      });
    });
    next();
  };
}

export const notFound: RequestHandler = (req, _res, next) => {
  next(errors.notFound(`No route for ${req.method} ${req.path}.`));
};

interface BodyParserError extends Error {
  type?: string;
  status?: number;
}

/** Maps every error to the `{ error }` shape. Unknown errors become 500 without internals. */
export function errorHandler(logger: Logger): ErrorRequestHandler {
  return (err, req, res, next) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    let appError: AppError;
    const parserError = err as BodyParserError;
    if (err instanceof AppError) {
      appError = err;
    } else if (parserError?.type === 'entity.too.large') {
      appError = new AppError(413, ErrorCode.PAYLOAD_TOO_LARGE, 'The request body is too large.');
    } else if (parserError?.type === 'entity.parse.failed') {
      appError = errors.validation(undefined, 'The request body is not valid JSON.');
    } else if (
      parserError?.type?.startsWith('encoding.') ||
      parserError?.type === 'charset.unsupported'
    ) {
      appError = errors.validation(undefined, 'The request body encoding is not supported.');
    } else {
      logger.error('unhandled error', {
        request_id: req.id,
        error:
          err instanceof Error
            ? { name: err.name, message: err.message, stack: err.stack }
            : String(err),
      });
      appError = new AppError(
        500,
        ErrorCode.INTERNAL_SERVER_ERROR,
        'Something went wrong. Try again.',
      );
    }
    const retryAfter = appError.details?.retry_after_s;
    if (typeof retryAfter === 'number') res.setHeader('Retry-After', String(retryAfter));
    res.status(appError.status).json({ error: appError.toBody() });
  };
}
