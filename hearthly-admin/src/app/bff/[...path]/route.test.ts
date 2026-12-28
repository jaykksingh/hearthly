// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { jwt } from "@/test/tokens";

const callApi = vi.hoisted(() => vi.fn());
const openApiStream = vi.hoisted(() => vi.fn());
vi.mock("@/lib/server/hearthlyApi", () => ({ callApi, openApiStream }));

import { GET, POST } from "./route";

const fresh = jwt({ aal: "aal2" });
const expiring = jwt({ aal: "aal2", exp: Math.floor(Date.now() / 1000) + 10 });

function req(
  method: string,
  path: string,
  opts: {
    body?: unknown;
    cookies?: Record<string, string>;
    raw?: string;
    headers?: Record<string, string>;
  } = {},
) {
  const headers = new Headers(opts.headers);
  if (opts.cookies) {
    headers.set(
      "cookie",
      Object.entries(opts.cookies)
        .map(([k, v]) => `${k}=${v}`)
        .join("; "),
    );
  }
  const r = new NextRequest(`http://localhost/bff${path}`, {
    method,
    headers,
    body:
      opts.raw ??
      (opts.body === undefined ? undefined : JSON.stringify(opts.body)),
  });
  const segments = new URL(`http://x${path}`).pathname
    .split("/")
    .filter(Boolean);
  return [r, { params: Promise.resolve({ path: segments }) }] as const;
}

const client = expect.objectContaining({ ip: null, userAgent: null });
const AT = jwt({ aal: "aal1" });
const AAL2 = jwt({ aal: "aal2" });
const session = (at = fresh, rt = "rt-1") => ({
  hearthly_at: at,
  hearthly_rt: rt,
});
const ok = (data: unknown) => ({ status: 200, json: { data } });
const err = (status: number, code: string) => ({
  status,
  json: { error: { code, message: code } },
});

function cookiesOf(res: Response) {
  const out: Record<
    string,
    { value: string; maxAge?: string; httpOnly: boolean }
  > = {};
  for (const line of res.headers.getSetCookie()) {
    const [pair, ...attrs] = line.split(";").map((s) => s.trim());
    const [name, value] = pair.split("=");
    out[name] = {
      value,
      maxAge: attrs
        .find((a) => a.toLowerCase().startsWith("max-age="))
        ?.split("=")[1],
      httpOnly: attrs.some((a) => a.toLowerCase() === "httponly"),
    };
  }
  return out;
}

beforeEach(() => {
  callApi.mockReset();
  openApiStream.mockReset();
});

describe("/bff route", () => {
  it("sign-in: stores the session in httpOnly cookies and keeps tokens out of the body", async () => {
    callApi.mockResolvedValue(
      ok({
        session: { access_token: AT, refresh_token: "RT", expires_at: "x" },
        mfa: { enrolled: true },
        staff_role: "ops",
        landing: "/dashboard",
      }),
    );
    const res = await POST(
      ...req("POST", "/admin/auth/sign-in", {
        body: { email: "a@b.in", password: "pw" },
      }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      data: {
        mfa: { enrolled: true },
        staff_role: "ops",
        landing: "/dashboard",
      },
    });
    const c = cookiesOf(res);
    expect(c.hearthly_at).toMatchObject({ value: AT, httpOnly: true });
    expect(c.hearthly_rt).toMatchObject({ value: "RT", httpOnly: true });
    expect(callApi).toHaveBeenCalledWith("POST", "/admin/auth/sign-in", {
      body: { email: "a@b.in", password: "pw" },
      client,
    });
  });

  it("sign-in errors pass through and set no cookies", async () => {
    callApi.mockResolvedValue({
      status: 401,
      json: {
        error: {
          code: "INVALID_CREDENTIALS",
          message: "x",
          details: { attempts_left: 3 },
        },
      },
    });
    const res = await POST(...req("POST", "/admin/auth/sign-in", { body: {} }));
    expect(res.status).toBe(401);
    expect((await res.json()).error.details.attempts_left).toBe(3);
    expect(res.headers.getSetCookie()).toEqual([]);
  });

  it("without a session: 401 and the API is not called", async () => {
    const res = await GET(...req("GET", "/admin/me"));
    expect(res.status).toBe(401);
    expect((await res.json()).error.code).toBe("UNAUTHORIZED");
    expect(callApi).not.toHaveBeenCalled();
  });

  it("forwards the access token from the cookie, with the query string", async () => {
    callApi.mockResolvedValue(ok({ items: [] }));
    const res = await GET(
      ...req("GET", "/admin/verification?status=new&page=2", {
        cookies: session(),
      }),
    );
    expect(res.status).toBe(200);
    expect(callApi).toHaveBeenCalledWith(
      "GET",
      "/admin/verification?status=new&page=2",
      {
        body: undefined,
        token: fresh,
        client,
      },
    );
  });

  it("refreshes a token that is about to expire, then stores the new session", async () => {
    callApi.mockImplementation(async (_m: string, path: string) =>
      path === "/admin/auth/refresh"
        ? ok({ session: { access_token: fresh, refresh_token: "rt-2" } })
        : ok({ staff_role: "ops" }),
    );
    const res = await GET(
      ...req("GET", "/admin/me", { cookies: session(expiring) }),
    );
    expect(res.status).toBe(200);
    expect(callApi.mock.calls.map((c) => c[1])).toEqual([
      "/admin/auth/refresh",
      "/admin/me",
    ]);
    expect(callApi.mock.calls[0][2]).toEqual({
      body: { refresh_token: "rt-1" },
      client,
    });
    expect(callApi.mock.calls[1][2].token).toBe(fresh);
    expect(cookiesOf(res).hearthly_rt.value).toBe("rt-2");
  });

  it("retries once with a refreshed token when the API answers 401", async () => {
    const renewed = jwt({ aal: "aal2", sub: "renewed" });
    callApi
      .mockResolvedValueOnce(err(401, "UNAUTHORIZED"))
      .mockResolvedValueOnce(
        ok({ session: { access_token: renewed, refresh_token: "rt-3" } }),
      )
      .mockResolvedValueOnce(ok({ fine: true }));
    const res = await GET(
      ...req("GET", "/admin/staff", { cookies: session(fresh, "rt-401") }),
    );
    expect(res.status).toBe(200);
    expect(callApi.mock.calls[2][2].token).toBe(renewed);
  });

  it("a final 401 (signed out everywhere, time limit) is passed on with its reason, without a refresh", async () => {
    const revoked = {
      status: 401,
      json: {
        error: {
          code: "UNAUTHORIZED",
          message: "You were signed out on all devices.",
          details: { reason: "session_revoked", revoked_because: "mfa_reset" },
        },
      },
    };
    callApi.mockResolvedValue(revoked);
    const res = await GET(
      ...req("GET", "/admin/me", { cookies: session(fresh, "rt-gone") }),
    );
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual(revoked.json);
    expect(callApi).toHaveBeenCalledTimes(1); // no refresh attempt
    expect(cookiesOf(res).hearthly_at.maxAge).toBe("0");
  });

  it("when the refresh is refused with a plain 401, the original answer is kept", async () => {
    const original = {
      status: 401,
      json: { error: { code: "UNAUTHORIZED", message: "Token expired." } },
    };
    callApi
      .mockResolvedValueOnce(original)
      .mockResolvedValueOnce(err(401, "UNAUTHORIZED"));
    const res = await GET(
      ...req("GET", "/admin/me", { cookies: session(fresh, "rt-x") }),
    );
    expect(res.status).toBe(401);
    expect((await res.json()).error.message).toBe("Token expired.");
  });

  it("a refused refresh (staff removed) passes the 403 on and clears the cookies", async () => {
    callApi.mockResolvedValue(err(403, "NOT_ADMIN"));
    const res = await GET(
      ...req("GET", "/admin/me", { cookies: session(expiring, "rt-removed") }),
    );
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe("NOT_ADMIN");
    const c = cookiesOf(res);
    expect(c.hearthly_at.maxAge).toBe("0");
    expect(c.hearthly_rt.maxAge).toBe("0");
  });

  describe("Supabase Auth busy or down during a refresh never signs anyone out", () => {
    it("a token that is still valid is used when the early refresh fails (503)", async () => {
      callApi.mockImplementation(async (_m: string, path: string) =>
        path === "/admin/auth/refresh"
          ? err(503, "AUTH_UNAVAILABLE")
          : ok({ staff_role: "ops" }),
      );
      const res = await GET(
        ...req("GET", "/admin/me", { cookies: session(expiring, "rt-down") }),
      );
      expect(res.status).toBe(200);
      expect(callApi.mock.calls[1][2].token).toBe(expiring);
      expect(res.headers.getSetCookie()).toEqual([]); // cookies untouched
    });

    it("an expired token with a rate-limited refresh: the 429 is passed on, cookies kept", async () => {
      const expired = jwt({
        aal: "aal2",
        exp: Math.floor(Date.now() / 1000) - 5,
      });
      callApi.mockResolvedValue(err(429, "RATE_LIMITED"));
      const res = await GET(
        ...req("GET", "/admin/me", { cookies: session(expired, "rt-busy") }),
      );
      expect(res.status).toBe(429);
      expect((await res.json()).error.code).toBe("RATE_LIMITED");
      expect(callApi).toHaveBeenCalledTimes(1); // the API call itself was not attempted
      expect(res.headers.getSetCookie()).toEqual([]);
    });

    it("a 401 whose refresh cannot happen (API unreachable) keeps the cookies", async () => {
      callApi
        .mockResolvedValueOnce(err(401, "UNAUTHORIZED"))
        .mockResolvedValueOnce(err(502, "NETWORK_ERROR"));
      const res = await GET(
        ...req("GET", "/admin/staff", { cookies: session(fresh, "rt-502") }),
      );
      expect(res.status).toBe(502);
      expect(res.headers.getSetCookie()).toEqual([]);
    });
  });

  it("the invite page's calls need no session and forward the browser", async () => {
    callApi.mockResolvedValue(ok({ email: "a@b.in", staff_role: "ops" }));
    for (const path of [
      "/admin/auth/invite/lookup",
      "/admin/auth/invite/accept",
    ]) {
      const res = await POST(
        ...req("POST", path, {
          body: { token: "t" },
          headers: { "user-agent": "Firefox" },
        }),
      );
      expect(res.status).toBe(200);
      expect(callApi).toHaveBeenLastCalledWith("POST", path, {
        body: { token: "t" },
        client: expect.objectContaining({ userAgent: "Firefox" }),
      });
    }
  });

  it("an API 401 that survives the refresh clears the cookies", async () => {
    callApi
      .mockResolvedValueOnce(err(401, "UNAUTHORIZED"))
      .mockResolvedValueOnce(
        ok({ session: { access_token: fresh, refresh_token: "rt-9" } }),
      )
      .mockResolvedValueOnce(err(401, "UNAUTHORIZED"));
    const res = await GET(
      ...req("GET", "/admin/me", { cookies: session(fresh, "rt-twice") }),
    );
    expect(res.status).toBe(401);
    expect(cookiesOf(res).hearthly_at.maxAge).toBe("0");
  });

  it("two-step verify replaces the session with the aal2 one", async () => {
    callApi.mockResolvedValue(
      ok({
        session: { access_token: AAL2, refresh_token: "RT2" },
        staff_role: "ops",
        landing: "/dashboard",
      }),
    );
    const res = await POST(
      ...req("POST", "/admin/auth/mfa/verify", {
        body: { code: "123456" },
        cookies: session(jwt({ aal: "aal1" })),
      }),
    );
    expect(await res.json()).toEqual({
      data: { staff_role: "ops", landing: "/dashboard" },
    });
    expect(cookiesOf(res).hearthly_at.value).toBe(AAL2);
  });

  it("sign-out always clears the cookies, even when the API call fails", async () => {
    callApi.mockResolvedValue(err(500, "INTERNAL_SERVER_ERROR"));
    const res = await POST(
      ...req("POST", "/admin/auth/sign-out", { cookies: session() }),
    );
    expect(res.status).toBe(204);
    expect(cookiesOf(res).hearthly_at.maxAge).toBe("0");
    expect(callApi).toHaveBeenCalledWith("POST", "/admin/auth/sign-out", {
      body: undefined,
      token: fresh,
      client,
    });
  });

  it("refresh is internal, other paths are not proxied, and bad JSON is a 400", async () => {
    expect(
      (await POST(...req("POST", "/admin/auth/refresh", { body: {} }))).status,
    ).toBe(404);
    expect(
      (await GET(...req("GET", "/auth/v1/user", { cookies: session() })))
        .status,
    ).toBe(404);
    const bad = await POST(
      ...req("POST", "/admin/auth/sign-in", { raw: "{nope" }),
    );
    expect(bad.status).toBe(400);
    expect(callApi).not.toHaveBeenCalled();
  });

  it("parallel requests share one refresh", async () => {
    let refreshes = 0;
    callApi.mockImplementation(async (_m: string, path: string) => {
      if (path === "/admin/auth/refresh") {
        refreshes++;
        await new Promise((r) => setTimeout(r, 20));
        return ok({
          session: { access_token: fresh, refresh_token: "rt-shared-2" },
        });
      }
      return ok({});
    });
    await Promise.all([
      GET(
        ...req("GET", "/admin/me", { cookies: session(expiring, "rt-shared") }),
      ),
      GET(
        ...req("GET", "/admin/staff", {
          cookies: session(expiring, "rt-shared"),
        }),
      ),
    ]);
    expect(refreshes).toBe(1);
  });

  it("passes the browser's IP and user agent to the API", async () => {
    callApi.mockResolvedValue(ok({}));
    await GET(
      ...req("GET", "/admin/me", {
        cookies: session(),
        headers: {
          "x-forwarded-for": "203.0.113.9, 10.0.0.1",
          "user-agent": "Mozilla/5.0",
        },
      }),
    );
    // One trusted proxy: the rightmost entry is the one it appended.
    expect(callApi.mock.calls[0][2].client).toEqual({
      ip: "10.0.0.1",
      userAgent: "Mozilla/5.0",
    });
  });

  it("a forged X-Forwarded-For or X-Real-IP cannot pick the IP the API sees (own rate-limit bucket, fake audit IP)", async () => {
    callApi.mockResolvedValue(ok({}));
    await POST(
      ...req("POST", "/admin/auth/sign-in", {
        body: { email: "a@b.in", password: "x" },
        headers: {
          "x-real-ip": "198.51.100.4",
          // "6.6.6.6" came from the client; the proxy appended the real address.
          "x-forwarded-for": "6.6.6.6, 203.0.113.9",
        },
      }),
    );
    expect(callApi.mock.calls[0][2].client.ip).toBe("203.0.113.9");
    await POST(
      ...req("POST", "/admin/auth/sign-in", {
        body: { email: "a@b.in", password: "x" },
        headers: { "x-real-ip": "198.51.100.4" },
      }),
    );
    expect(callApi.mock.calls[1][2].client.ip).toBeNull();
  });

  it("past the session's hard end it answers 401 session_limit with the hours, without asking the API", async () => {
    const startedS = Math.floor(Date.now() / 1000) - 13 * 3600;
    const res = await GET(
      ...req("GET", "/admin/me", {
        cookies: session(jwt({ aal: "aal2", startedS }), "rt-x"),
      }),
    );
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({
      error: {
        code: "UNAUTHORIZED",
        details: { reason: "session_limit", max_hours: 12 },
      },
    });
    expect(callApi).not.toHaveBeenCalled();
    expect(cookiesOf(res).hearthly_at.maxAge).toBe("0");
  });

  it("cookies expire at the session's end (sign-in + 12 h), and a refresh does not extend it", async () => {
    const startedS = Math.floor(Date.now() / 1000) - 10 * 3600; // signed in 10 h ago
    const old = jwt({
      aal: "aal2",
      startedS,
      exp: Math.floor(Date.now() / 1000) + 10,
    });
    const renewed = jwt({ aal: "aal2", startedS });
    callApi.mockImplementation(async (_m: string, path: string) =>
      path === "/admin/auth/refresh"
        ? ok({ session: { access_token: renewed, refresh_token: "rt-r" } })
        : ok({}),
    );
    const res = await GET(
      ...req("GET", "/admin/me", { cookies: session(old, "rt-old") }),
    );
    // 2 h left, plus an hour's grace so the browser still sends them at the end and the
    // console can say "signed out after 12 hours" instead of just losing the cookies.
    const maxAge = Number(cookiesOf(res).hearthly_at.maxAge);
    expect(maxAge).toBeGreaterThan(3 * 3600 - 60);
    expect(maxAge).toBeLessThanOrEqual(3 * 3600);
  });

  describe("session event stream (GET /admin/auth/session/events)", () => {
    const sse = (text: string) =>
      new ReadableStream<Uint8Array>({
        start(c) {
          c.enqueue(new TextEncoder().encode(text));
          c.close();
        },
      });

    it("passes the API's stream through unbuffered, with the session token and client", async () => {
      openApiStream.mockResolvedValue({
        status: 200,
        stream: sse("event: ready\ndata: {}\n\n"),
      });
      const res = await GET(
        ...req("GET", "/admin/auth/session/events", {
          cookies: session(),
          headers: { "x-forwarded-for": "203.0.113.9", "user-agent": "UA" },
        }),
      );
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toMatch(/^text\/event-stream/);
      expect(res.headers.get("cache-control")).toContain("no-transform");
      expect(await res.text()).toBe("event: ready\ndata: {}\n\n");
      const [path, opts] = openApiStream.mock.calls[0];
      expect(path).toBe("/admin/auth/session/events");
      expect(opts).toMatchObject({
        token: fresh,
        client: { ip: "203.0.113.9", userAgent: "UA" },
      });
      expect(opts.signal).toBeInstanceOf(AbortSignal);
      expect(callApi).not.toHaveBeenCalled();
    });

    it("a refused stream (session over) signs the browser out and passes the reason on", async () => {
      const revoked = {
        status: 401,
        json: {
          error: {
            code: "UNAUTHORIZED",
            message: "Signed out on another device.",
            details: {
              reason: "session_revoked",
              revoked_because: "signed_out",
            },
          },
        },
      };
      openApiStream.mockResolvedValue(revoked);
      const res = await GET(
        ...req("GET", "/admin/auth/session/events", { cookies: session() }),
      );
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual(revoked.json);
      expect(cookiesOf(res).hearthly_at.maxAge).toBe("0");
      expect(callApi).not.toHaveBeenCalled(); // final reason: no refresh attempt
    });

    it("refreshes an expiring token first and stores the new cookies on the stream response", async () => {
      const renewed = jwt({ aal: "aal2", sub: "renewed" });
      callApi.mockResolvedValue(
        ok({ session: { access_token: renewed, refresh_token: "rt-new" } }),
      );
      openApiStream.mockResolvedValue({
        status: 200,
        stream: sse(": ping\n\n"),
      });
      const res = await GET(
        ...req("GET", "/admin/auth/session/events", {
          cookies: session(expiring, "rt-stream"),
        }),
      );
      expect(res.status).toBe(200);
      expect(openApiStream.mock.calls[0][1].token).toBe(renewed);
      expect(cookiesOf(res).hearthly_rt.value).toBe("rt-new");
    });
  });
});
