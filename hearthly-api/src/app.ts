import express, { Router } from 'express';
import type { AppDeps } from './deps.js';
import {
  cors,
  errorHandler,
  forwardingSecretCheck,
  notFound,
  requestId,
  requestLogger,
  securityHeaders,
} from './http/middleware.js';
import { signedInUserId } from './auth/middleware.js';
import { requestRateLimit } from './http/rateLimit.js';
import { adminRouter } from './modules/admin/routes.js';
import { authRouter } from './modules/auth/routes.js';
import { health } from './modules/health/routes.js';
import { onboardingRouter } from './modules/onboarding/routes.js';
import { partnerRouter } from './modules/partner/routes.js';

/**
 * Request pipeline (PLT-FND-05): request id -> security headers -> access log -> CORS ->
 * forwarding secret check -> request limit (per signed-in person, else per client IP) -> JSON body (size-limited) -> /api/v1 routes -> 404 -> error
 * handler. Every response is `{ data }` or `{ error }`.
 */
export function createApp(deps: AppDeps) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', deps.trustProxy);

  app.use(requestId);
  app.use(securityHeaders);
  app.use(requestLogger(deps.logger));
  app.use(cors(deps.corsOrigins));
  app.use(forwardingSecretCheck(deps.forwardingSecret, deps.logger));
  app.use(
    requestRateLimit({
      ipLimit: deps.requestsPerMinute ?? 600,
      userLimit: deps.userRequestsPerMinute ?? 300,
      identify: (req) => signedInUserId(deps.auth, req),
      forwardingSecret: deps.forwardingSecret,
    }),
  );
  app.use(express.json({ limit: deps.jsonBodyLimit }));

  app.get('/health', health);

  const v1 = Router();
  v1.get('/health', health);
  v1.use('/auth', authRouter(deps));
  v1.use('/onboarding', onboardingRouter(deps));
  v1.use('/partner', partnerRouter(deps));
  v1.use('/admin', adminRouter(deps));
  app.use('/api/v1', v1);

  app.use(notFound);
  app.use(errorHandler(deps.logger));
  return app;
}
