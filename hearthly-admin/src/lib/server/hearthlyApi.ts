import { API_MOCK, ApiError, NETWORK_ERROR_MESSAGE } from "@/lib/api/http";

/**
 * Server-side client for hearthly-api, used only by the /bff route. `API_URL` is a server
 * variable: the browser never calls the API (or Supabase) directly.
 */
export const API_URL = process.env.API_URL || "http://localhost:4000/api/v1";

export interface ApiResult {
  status: number;
  /** The API's JSON body (`{ data }` / `{ error }`), or null for 204. */
  json: unknown;
}

/** The browser behind a /bff request (for audit logs and rate limits in the API). */
export interface ClientInfo {
  ip: string | null;
  userAgent: string | null;
}

/**
 * Shared with hearthly-api (CLIENT_FORWARDING_SECRET). It is what lets the API tell staff
 * apart: without it every request looks like this server, so audit logs would show the
 * wrong IP and per-IP limits would be one bucket for everyone. So it is required (except
 * in mock mode) and a missing value fails loudly instead of quietly sharing a bucket.
 */
const FORWARDING_SECRET =
  process.env.CLIENT_FORWARDING_SECRET?.trim() || undefined;

export const CONFIG_ERROR_MESSAGE =
  "The admin console is not configured: CLIENT_FORWARDING_SECRET is missing. Set it to the same value as in hearthly-api.";

/** Committed in .env.example files: anyone can read them, so production refuses them. */
const PUBLIC_FORWARDING_SECRETS = ["dev-only-forwarding-secret-change-me"];
/** Same rule as hearthly-api: random and long enough not to be guessed. */
const FORWARDING_SECRET_MIN_PROD = 32;

/**
 * Why the forwarding secret cannot be used, or null. Missing is refused everywhere (outside
 * mock mode); in production (`next build` + `next start`) a public example
 * value or one under 32 characters is refused too: with it anyone could make the API record
 * and rate-limit whatever IP they like. hearthly-api applies the same rules at boot.
 */
export function forwardingSecretProblem(
  secret: string | undefined,
  production: boolean,
): string | null {
  if (!secret) return CONFIG_ERROR_MESSAGE;
  if (!production) return null;
  if (
    PUBLIC_FORWARDING_SECRETS.includes(secret) ||
    /change-?me|dev-only|example/i.test(secret)
  ) {
    return "The admin console is not configured: CLIENT_FORWARDING_SECRET is a public example value. Generate one (openssl rand -base64 48) and set the same value in hearthly-api.";
  }
  if (secret.length < FORWARDING_SECRET_MIN_PROD) {
    return `The admin console is not configured: CLIENT_FORWARDING_SECRET must be at least ${FORWARDING_SECRET_MIN_PROD} characters in production. Generate one (openssl rand -base64 48) and set the same value in hearthly-api.`;
  }
  return null;
}

const SECRET_PROBLEM = forwardingSecretProblem(
  FORWARDING_SECRET,
  process.env.NODE_ENV === "production",
);

function apiHeaders(opts: {
  body?: unknown;
  token?: string | null;
  client?: ClientInfo;
  accept?: string;
}) {
  const headers = new Headers({ Accept: opts.accept ?? "application/json" });
  if (opts.body !== undefined) headers.set("Content-Type", "application/json");
  if (opts.token) headers.set("Authorization", `Bearer ${opts.token}`);
  // Always sent, so the API never mistakes this server for the client.
  headers.set("X-Client-Forwarding-Secret", FORWARDING_SECRET!);
  if (opts.client?.ip) headers.set("X-Client-Ip", opts.client.ip);
  if (opts.client?.userAgent)
    headers.set("X-Client-User-Agent", opts.client.userAgent.slice(0, 200));
  return headers;
}

/** What the browser sees for any set-up problem; the details go to the server log only. */
export const CONFIG_ERROR_PUBLIC_MESSAGE =
  "The admin console is not set up correctly. Please contact the Hearthly tech team.";

const configError = (): ApiResult => {
  console.error(SECRET_PROBLEM ?? CONFIG_ERROR_MESSAGE);
  return {
    status: 500,
    json: new ApiError(
      500,
      "CONFIG_ERROR",
      CONFIG_ERROR_PUBLIC_MESSAGE,
    ).toBody(),
  };
};

/**
 * The API's own CONFIG_ERROR (for example a forwarding secret that does not match) names
 * its settings; that is for the server log, never for a public page.
 */
function hideConfigDetails(status: number, json: unknown): unknown {
  const error = (json as { error?: { code?: unknown; message?: unknown } })
    ?.error;
  if (error?.code !== "CONFIG_ERROR") return json;
  console.error(`hearthly-api: ${String(error.message)}`);
  return new ApiError(
    status,
    "CONFIG_ERROR",
    CONFIG_ERROR_PUBLIC_MESSAGE,
  ).toBody();
}

/** An open Server-Sent Events stream from the API. */
export interface ApiStream {
  status: 200;
  stream: ReadableStream<Uint8Array>;
}

/**
 * Opens GET /admin/auth/session/events (Server-Sent Events) and returns the live stream, or
 * the API's JSON answer when it refused (401 session over, 403 no access). Closing the
 * browser's request aborts `signal`, which closes the stream to the API.
 */
export async function openApiStream(
  path: string,
  opts: { token: string; client?: ClientInfo; signal?: AbortSignal },
): Promise<ApiStream | ApiResult> {
  if (API_MOCK) {
    const { mockSessionEvents } = await import("@/lib/api/mock");
    try {
      return {
        status: 200,
        stream: mockSessionEvents(opts.token, opts.signal),
      };
    } catch (e) {
      if (e instanceof ApiError) return { status: e.status, json: e.toBody() };
      throw e;
    }
  }
  if (SECRET_PROBLEM) return configError();
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      headers: apiHeaders({ ...opts, accept: "text/event-stream" }),
      cache: "no-store",
      signal: opts.signal,
    });
  } catch {
    return {
      status: 502,
      json: new ApiError(502, "NETWORK_ERROR", NETWORK_ERROR_MESSAGE).toBody(),
    };
  }
  if (
    res.ok &&
    res.body &&
    res.headers.get("content-type")?.startsWith("text/event-stream")
  ) {
    return { status: 200, stream: res.body };
  }
  const json = await res.json().catch(() => null);
  return {
    status: res.ok ? 502 : res.status,
    json: json
      ? hideConfigDetails(res.status, json)
      : new ApiError(
          res.status,
          "INTERNAL_SERVER_ERROR",
          `Request failed (${res.status})`,
        ).toBody(),
  };
}

export async function callApi(
  method: string,
  path: string,
  opts: { body?: unknown; token?: string | null; client?: ClientInfo } = {},
): Promise<ApiResult> {
  if (API_MOCK) {
    const { handleMock } = await import("@/lib/api/mock");
    try {
      const data = await handleMock(
        method,
        path,
        opts.body,
        opts.token ?? undefined,
      );
      // Copy like a real response would be, so nothing outside can change mock records.
      return data === undefined
        ? { status: 204, json: null }
        : { status: 200, json: { data: structuredClone(data) } };
    } catch (e) {
      if (e instanceof ApiError) return { status: e.status, json: e.toBody() };
      throw e;
    }
  }

  if (SECRET_PROBLEM) return configError();

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: apiHeaders(opts),
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      cache: "no-store",
    });
  } catch {
    return {
      status: 502,
      json: new ApiError(502, "NETWORK_ERROR", NETWORK_ERROR_MESSAGE).toBody(),
    };
  }
  if (res.status === 204) return { status: 204, json: null };
  const json = await res.json().catch(() => null);
  return {
    status: res.status,
    json: json
      ? hideConfigDetails(res.status, json)
      : new ApiError(
          res.status,
          "INTERNAL_SERVER_ERROR",
          `Request failed (${res.status})`,
        ).toBody(),
  };
}
