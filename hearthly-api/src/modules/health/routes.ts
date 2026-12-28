import type { RequestHandler } from 'express';
import { sendData } from '../../http/respond.js';

/** GET /api/v1/health (and the /health alias): liveness only, no dependencies touched. */
export const health: RequestHandler = (_req, res) => {
  sendData(res, { status: 'ok', service: 'hearthly-api', timestamp: new Date().toISOString() });
};
