import type { Response } from 'express';

/** Success shape: `{ "data": ... }` (API_CONTRACT_M1.md "Conventions"). */
export function sendData<T>(res: Response, data: T, status = 200): void {
  res.status(status).json({ data });
}

export function sendNoContent(res: Response): void {
  res.status(204).end();
}
