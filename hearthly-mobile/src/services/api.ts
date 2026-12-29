import { env } from '@/config/env';

/**
 * An error answered by hearthly-api (`{ error: { code, message, details } }`,
 * API_CONTRACT_M1 "Conventions"), or a local one: NETWORK_ERROR (no answer or
 * timed out, status 0) and CONFIG_ERROR (no API_URL in this build).
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** Sent as JSON, or as multipart/form-data when it is a FormData (photos). */
  body?: unknown;
  /** Bearer access token. */
  token?: string | null;
  timeoutMs?: number;
};

/** No answer in this long counts as a network error (a bad mobile signal). */
const TIMEOUT_MS = 20_000;

/**
 * One call to hearthly-api. Resolves with `data` (null for 204), throws
 * ApiError otherwise. The app never calls Supabase; it has no Supabase key.
 */
export async function apiRequest<T>(
  path: string,
  opts: RequestOptions = {},
): Promise<T> {
  if (!env.apiUrl) {
    throw new ApiError(0, 'CONFIG_ERROR', 'API_URL is not set in this build.');
  }
  const headers: Record<string, string> = { Accept: 'application/json' };
  const form = opts.body instanceof FormData ? opts.body : null;
  // For a form, fetch sets the content type itself (it holds the boundary).
  if (opts.body !== undefined && !form) {
    headers['Content-Type'] = 'application/json';
  }
  if (opts.token) {
    headers.Authorization = `Bearer ${opts.token}`;
  }
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    opts.timeoutMs ?? TIMEOUT_MS,
  );
  let res: Response;
  try {
    res = await fetch(`${env.apiUrl}${path}`, {
      method: opts.method ?? 'GET',
      headers,
      body:
        form ??
        (opts.body === undefined ? undefined : JSON.stringify(opts.body)),
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Could not reach Hearthly.');
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 204) {
    return null as T;
  }
  const json = (await res.json().catch(() => null)) as {
    data?: T;
    error?: {
      code?: string;
      message?: string;
      details?: Record<string, unknown>;
    };
  } | null;
  if (!res.ok || json?.error) {
    const err = json?.error;
    throw new ApiError(
      res.status,
      err?.code ?? 'INTERNAL_SERVER_ERROR',
      err?.message ?? `Request failed (${res.status})`,
      err?.details,
    );
  }
  return (json?.data ?? null) as T;
}
