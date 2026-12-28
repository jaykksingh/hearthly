import { NextResponse, type NextRequest } from "next/server";
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  cookieOptions,
  expiresSoon,
  COOKIE_GRACE_S,
  SESSION_MAX_HOURS,
  readSession,
  sessionSecondsLeft,
  type SessionTokens,
} from "@/lib/auth/session";
import { clientIpFrom } from "@/lib/server/clientIp";
import {
  callApi,
  openApiStream,
  type ApiResult,
  type ApiStream,
  type ClientInfo,
} from "@/lib/server/hearthlyApi";

/**
 * Backend-for-frontend: the browser calls /bff/admin/... and this handler calls
 * hearthly-api with the session from httpOnly cookies. Tokens never reach browser JS.
 *
 * - Sign-in and two-step verify responses carry a session: it is stored in cookies and
 *   removed from the body.
 * - The access token is refreshed shortly before it expires (and once on a 401).
 * - Sign-out always clears the cookies, even if the API call fails.
 * - A refresh the API refuses (expired, 12-hour limit reached, or no longer staff) clears
 *   the cookies. A refresh that could not happen (429 busy, 503 Supabase Auth down) keeps
 *   them: the error is passed on and the next request tries again. Cookies expire at the session's hard end (sign-in + 12 h); refreshing the
 *   token never moves that.
 * - The browser's IP and user agent are forwarded to the API for audit logs and rate limits.
 * - GET /admin/auth/session/events is a Server-Sent Events stream, passed through as it
 *   comes (no buffering), so the console hears at once when its session ends.
 */

/** No session needed: sign-in, and the invite link's page (the person has no account yet). */
const PUBLIC = new Set([
  "/admin/auth/sign-in",
  "/admin/auth/invite/lookup",
  "/admin/auth/invite/accept",
]);
const ISSUES_SESSION = new Set([
  "/admin/auth/sign-in",
  "/admin/auth/mfa/verify",
]);
const SIGN_OUT = "/admin/auth/sign-out";
const EVENTS = "/admin/auth/session/events";
/** Internal: only this handler refreshes. */
const BLOCKED = new Set(["/admin/auth/refresh"]);

type Ctx = { params: Promise<{ path: string[] }> };

const json = (status: number, body: unknown) =>
  status === 204
    ? new NextResponse(null, { status })
    : NextResponse.json(body, { status });

const errorBody = (code: string, message: string) => ({
  error: { code, message },
});

function setSession(res: NextResponse, s: SessionTokens) {
  // Expire with the session itself (sign-in + 12 h, plus a short grace so the end can be
  // explained), never 12 h from this refresh.
  const left = sessionSecondsLeft(s.access_token);
  const maxAge = left > 0 ? left + COOKIE_GRACE_S : 0;
  res.cookies.set(ACCESS_COOKIE, s.access_token, { ...cookieOptions, maxAge });
  res.cookies.set(REFRESH_COOKIE, s.refresh_token, {
    ...cookieOptions,
    maxAge,
  });
}

function clearSession(res: NextResponse) {
  res.cookies.set(ACCESS_COOKIE, "", { ...cookieOptions, maxAge: 0 });
  res.cookies.set(REFRESH_COOKIE, "", { ...cookieOptions, maxAge: 0 });
}

/** The browser behind this request (see lib/server/clientIp.ts for what is trusted). */
function clientOf(req: NextRequest): ClientInfo {
  return {
    ip: clientIpFrom(req.headers),
    userAgent: req.headers.get("user-agent"),
  };
}

/** One refresh per refresh token at a time (parallel requests share it). */
const inflight = new Map<string, Promise<ApiResult>>();
function refresh(refreshToken: string, client: ClientInfo): Promise<ApiResult> {
  let p = inflight.get(refreshToken);
  if (!p) {
    p = callApi("POST", "/admin/auth/refresh", {
      body: { refresh_token: refreshToken },
      client,
    }).finally(() => setTimeout(() => inflight.delete(refreshToken), 5_000));
    inflight.set(refreshToken, p);
  }
  return p;
}

/**
 * Whether a failed refresh means the session is over (401: the refresh token is gone or the
 * time limit passed; 403: no longer staff). A 429 or 5xx only means Supabase Auth was busy
 * or down: the session is kept, so an outage never signs anyone out.
 */
const isRefusal = (r: ApiResult) => r.status === 401 || r.status === 403;

const sessionOf = (r: ApiResult): SessionTokens | null => {
  const s = (r.json as { data?: { session?: SessionTokens } } | null)?.data
    ?.session;
  return s?.access_token && s.refresh_token ? s : null;
};

async function handle(req: NextRequest, ctx: Ctx) {
  const { path: segments } = await ctx.params;
  const path = `/${segments.map(encodeURIComponent).join("/")}`;
  if (!path.startsWith("/admin/") || BLOCKED.has(path)) {
    return json(404, errorBody("NOT_FOUND", "Not found."));
  }
  const method = req.method;
  let body: unknown;
  if (method !== "GET" && method !== "HEAD") {
    const text = await req.text();
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        return json(
          400,
          errorBody("VALIDATION_FAILED", "The request body is not valid JSON."),
        );
      }
    }
  }
  const target = `${path}${req.nextUrl.search}`;
  const client = clientOf(req);

  if (PUBLIC.has(path)) {
    return respond(path, await callApi(method, target, { body, client }), null);
  }

  let session = readSession(req.cookies);
  if (!session) {
    const res = json(401, errorBody("UNAUTHORIZED", "Sign in to continue."));
    clearSession(res);
    return res;
  }

  if (path !== SIGN_OUT && sessionSecondsLeft(session.access_token) === 0) {
    // Past the session's hard end: say why, without asking the API.
    const res = json(401, {
      error: {
        code: "UNAUTHORIZED",
        message: `You were signed out because admin sessions last ${SESSION_MAX_HOURS} hours. Sign in again.`,
        details: { reason: "session_limit", max_hours: SESSION_MAX_HOURS },
      },
    });
    clearSession(res);
    return res;
  }

  let renewed: SessionTokens | null = null;
  const renew = async (): Promise<ApiResult | null> => {
    const r = await refresh(session!.refresh_token, client);
    const s = sessionOf(r);
    if (!s) return r; // refused: pass the API's answer on and sign the browser out
    session = renewed = s;
    return null;
  };

  if (path !== SIGN_OUT && expiresSoon(session.access_token)) {
    const refused = await renew();
    if (refused && isRefusal(refused)) return signedOut(refused);
    // Supabase Auth busy or down: nothing was decided. Use the current token while it is
    // still valid; once it has expired, pass the 429/503 on and keep the cookies.
    if (refused && expiresSoon(session.access_token, Date.now(), 0)) {
      return json(refused.status, refused.json);
    }
  }

  const streaming = path === EVENTS && method === "GET";
  const send = (): Promise<ApiResult | ApiStream> =>
    streaming
      ? openApiStream(target, {
          token: session!.access_token,
          client,
          signal: req.signal,
        })
      : callApi(method, target, {
          body,
          token: session!.access_token,
          client,
        });

  let result = await send();
  if (
    result.status === 401 &&
    path !== SIGN_OUT &&
    !renewed &&
    !endReasonOf(result as ApiResult)
  ) {
    const refused = await renew();
    // Busy or down (429, 5xx): say so and keep the session; the next request tries again.
    if (refused && !isRefusal(refused)) {
      return json(refused.status, refused.json);
    }
    // A refused refresh says less than the original answer (the refresh token is simply
    // gone); keep the original unless the refresh said something more specific.
    if (refused)
      return signedOut(
        refused.status === 401 ? (result as ApiResult) : refused,
      );
    result = await send();
  }

  if ("stream" in result) {
    const res = new NextResponse(result.stream, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        // no-transform: Next's compression (and proxies) must not buffer the stream.
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
    if (renewed) setSession(res, renewed);
    return res;
  }

  if (path === SIGN_OUT) {
    // Always leave the browser signed out, whatever the API said.
    const res = json(204, null);
    clearSession(res);
    return res;
  }
  if (result.status === 401) return signedOut(result);
  return respond(path, result, renewed);
}

/**
 * The API's reason when a 401 is final (time limit reached, signed out everywhere): a refresh
 * cannot help, and trying one would replace the reason with a plain "expired".
 */
function endReasonOf(r: ApiResult): string | null {
  const reason = (
    r.json as { error?: { details?: { reason?: unknown } } } | null
  )?.error?.details?.reason;
  return reason === "session_limit" || reason === "session_revoked"
    ? reason
    : null;
}

function signedOut(r: ApiResult) {
  const status = r.status === 403 || r.status === 401 ? r.status : 401;
  const res = json(
    status,
    r.json && typeof r.json === "object" && "error" in r.json
      ? r.json
      : errorBody("UNAUTHORIZED", "Your session has ended. Sign in again."),
  );
  clearSession(res);
  return res;
}

function respond(path: string, r: ApiResult, renewed: SessionTokens | null) {
  let payload = r.json;
  let issued: SessionTokens | null = null;
  if (ISSUES_SESSION.has(path) && r.status === 200) {
    issued = sessionOf(r);
    const data = { ...(r.json as { data: Record<string, unknown> }).data };
    delete data.session;
    payload = { data };
  }
  const res = json(r.status, payload);
  const toStore = issued ?? renewed;
  if (toStore) setSession(res, toStore);
  return res;
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
