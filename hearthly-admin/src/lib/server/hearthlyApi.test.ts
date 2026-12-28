// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { jwt } from "@/test/tokens";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("callApi (real API)", () => {
  beforeEach(() =>
    vi.stubEnv("CLIENT_FORWARDING_SECRET", "shared-secret-0123456789"),
  );

  it("calls hearthly-api with the bearer token and returns status + body", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ data: { ok: 1 } }), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const { callApi, API_URL } = await import("./hearthlyApi");
    const r = await callApi("POST", "/admin/auth/mfa/verify", {
      body: { code: "1" },
      token: "tok",
    });
    expect(r).toEqual({ status: 200, json: { data: { ok: 1 } } });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${API_URL}/admin/auth/mfa/verify`);
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer tok");
    expect(init.body).toBe(JSON.stringify({ code: "1" }));
  });

  it("maps 204 and an unreachable API", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(null, { status: 204 })),
    );
    const { callApi } = await import("./hearthlyApi");
    expect(await callApi("POST", "/admin/auth/sign-out")).toEqual({
      status: 204,
      json: null,
    });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fail")));
    const down = await callApi("GET", "/admin/me");
    expect(down.status).toBe(502);
    expect(down.json).toMatchObject({ error: { code: "NETWORK_ERROR" } });
  });
});

describe("callApi forwards the browser to the API", () => {
  it("sends the client IP and agent with the shared secret", async () => {
    vi.stubEnv("CLIENT_FORWARDING_SECRET", "shared-secret-0123456789");
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ data: {} }), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const { callApi } = await import("./hearthlyApi");
    await callApi("GET", "/admin/me", {
      token: "t",
      client: { ip: "203.0.113.5", userAgent: "Mozilla/5.0" },
    });
    const h = new Headers(fetchMock.mock.calls[0][1].headers);
    expect(h.get("X-Client-Forwarding-Secret")).toBe(
      "shared-secret-0123456789",
    );
    expect(h.get("X-Client-Ip")).toBe("203.0.113.5");
    expect(h.get("X-Client-User-Agent")).toBe("Mozilla/5.0");
  });

  it("without a configured secret it refuses (CONFIG_ERROR) instead of calling the API as one shared client", async () => {
    vi.stubEnv("CLIENT_FORWARDING_SECRET", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { callApi, CONFIG_ERROR_MESSAGE, CONFIG_ERROR_PUBLIC_MESSAGE } =
      await import("./hearthlyApi");
    const r = await callApi("POST", "/admin/auth/sign-in", {
      body: { email: "a@b.in", password: "x" },
      client: { ip: "203.0.113.5", userAgent: "x" },
    });
    // The public sign-in page never names settings; the server log does.
    expect(r).toEqual({
      status: 500,
      json: {
        error: { code: "CONFIG_ERROR", message: CONFIG_ERROR_PUBLIC_MESSAGE },
      },
    });
    expect(JSON.stringify(r.json)).not.toMatch(/CLIENT_FORWARDING_SECRET/);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith(CONFIG_ERROR_MESSAGE);
    error.mockRestore();
  });

  it("hides the details of the API's own CONFIG_ERROR (a secret that does not match)", async () => {
    vi.stubEnv("CLIENT_FORWARDING_SECRET", "local-secret-0123456789");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: {
              code: "CONFIG_ERROR",
              message:
                "X-Client-Forwarding-Secret does not match CLIENT_FORWARDING_SECRET.",
            },
          }),
          { status: 500 },
        ),
      ),
    );
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { callApi, CONFIG_ERROR_PUBLIC_MESSAGE } =
      await import("./hearthlyApi");
    const r = await callApi("POST", "/admin/auth/sign-in", {
      body: { email: "a@b.in", password: "x" },
    });
    expect(r).toEqual({
      status: 500,
      json: {
        error: { code: "CONFIG_ERROR", message: CONFIG_ERROR_PUBLIC_MESSAGE },
      },
    });
    expect(error).toHaveBeenCalledWith(
      expect.stringMatching(/CLIENT_FORWARDING_SECRET/),
    );
    error.mockRestore();
  });

  it("in production refuses a public or short secret (CONFIG_ERROR) and never calls the API", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    for (const [secret, why] of [
      ["dev-only-forwarding-secret-change-me", /public example value/],
      ["shared-secret-0123456789", /at least 32 characters/],
    ] as const) {
      vi.stubEnv("CLIENT_FORWARDING_SECRET", secret);
      vi.resetModules();
      const { callApi, CONFIG_ERROR_PUBLIC_MESSAGE } =
        await import("./hearthlyApi");
      const r = await callApi("GET", "/admin/me", {
        client: { ip: null, userAgent: null },
      });
      expect(r.status).toBe(500);
      expect(r.json).toMatchObject({
        error: { code: "CONFIG_ERROR", message: CONFIG_ERROR_PUBLIC_MESSAGE },
      });
      expect(error).toHaveBeenLastCalledWith(expect.stringMatching(why));
    }
    expect(fetchMock).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it("in production a strong secret works, and stray spaces or a newline are dropped", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const strong = "k3J9vQ2mX7pL5sT8wR1zN4bH6cF0dG2yA9eU";
    vi.stubEnv("CLIENT_FORWARDING_SECRET", ` ${strong}\n`);
    vi.resetModules();
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ data: {} }), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const { callApi } = await import("./hearthlyApi");
    expect((await callApi("GET", "/admin/me")).status).toBe(200);
    const h = new Headers(fetchMock.mock.calls[0][1].headers);
    expect(h.get("X-Client-Forwarding-Secret")).toBe(strong);
  });

  it("sends the secret even when the client IP is unknown, so the API never treats this server as the client", async () => {
    vi.stubEnv("CLIENT_FORWARDING_SECRET", "shared-secret-0123456789");
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ data: {} }), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const { callApi } = await import("./hearthlyApi");
    await callApi("GET", "/admin/me", {
      client: { ip: null, userAgent: null },
    });
    const h = new Headers(fetchMock.mock.calls[0][1].headers);
    expect(h.get("X-Client-Forwarding-Secret")).toBe(
      "shared-secret-0123456789",
    );
    expect(h.get("X-Client-Ip")).toBeNull();
  });
});

describe("callApi (NEXT_PUBLIC_API_MOCK=1)", () => {
  async function mockMode() {
    vi.stubEnv("NEXT_PUBLIC_API_MOCK", "1");
    vi.resetModules();
    const mod = await import("./hearthlyApi");
    (await import("@/lib/api/mock")).resetMock();
    return mod.callApi;
  }

  it("needs a two-step session for admin routes, like the API", async () => {
    const callApi = await mockMode();
    expect((await callApi("GET", "/admin/me")).status).toBe(401);
    const aal1 = await callApi("GET", "/admin/me", {
      token: jwt({ aal: "aal1" }),
    });
    expect(aal1).toMatchObject({
      status: 403,
      json: { error: { code: "MFA_REQUIRED" } },
    });
    expect(
      (await callApi("GET", "/admin/me", { token: jwt({ aal: "aal2" }) }))
        .status,
    ).toBe(200);
  });

  it("an email containing 'removed' signs in but loses access (staff role deleted)", async () => {
    const callApi = await mockMode();
    const token = jwt({ aal: "aal2", email: "removed@hearthly.local" });
    const r = await callApi("GET", "/admin/me", { token });
    expect(r).toMatchObject({
      status: 403,
      json: { error: { code: "FORBIDDEN" } },
    });
  });

  it("enrolment is idempotent and verify issues an aal2 session", async () => {
    const callApi = await mockMode();
    const signIn = await callApi("POST", "/admin/auth/sign-in", {
      body: { email: "new@hearthly.local", password: "pw" },
    });
    const at = (signIn.json as { data: { session: { access_token: string } } })
      .data.session.access_token;
    const a = await callApi("POST", "/admin/auth/mfa/enrol", { token: at });
    const b = await callApi("POST", "/admin/auth/mfa/enrol", { token: at });
    expect(a.json).toEqual(b.json);
    const v = await callApi("POST", "/admin/auth/mfa/verify", {
      token: at,
      body: { code: "123456" },
    });
    const aal2 = (v.json as { data: { session: { access_token: string } } })
      .data.session.access_token;
    expect(
      JSON.parse(Buffer.from(aal2.split(".")[1], "base64url").toString()).aal,
    ).toBe("aal2");
  });

  it("returns copies, so cached (frozen) responses never freeze the mock's records", async () => {
    const callApi = await mockMode();
    const token = jwt({ aal: "aal2" });
    const first = (await callApi("GET", "/admin/staff", { token })).json as {
      data: { items: object[] };
    };
    Object.freeze(first.data.items[1]);
    const reset = await callApi(
      "POST",
      "/admin/staff/00000000-0000-4000-8000-000000000110/mfa-reset",
      {
        token,
      },
    );
    expect(reset.status).toBe(204);
  });

  it("counts wrong passwords per email: one person's typos never lock another", async () => {
    const callApi = await mockMode();
    const attempt = (email: string) =>
      callApi("POST", "/admin/auth/sign-in", {
        body: { email, password: "wrong" },
      });
    for (let i = 0; i < 4; i++) await attempt("a@hearthly.local");
    const other = await attempt("b@hearthly.local");
    expect(other.json).toMatchObject({
      error: { code: "INVALID_CREDENTIALS", details: { attempts_left: 4 } },
    });
    expect((await attempt("a@hearthly.local")).json).toMatchObject({
      error: { code: "ACCOUNT_LOCKED" },
    });
  });

  it("/admin/me says when the session ends (sign-in + 12 h)", async () => {
    const callApi = await mockMode();
    const started = Math.floor(Date.now() / 1000) - 3600;
    const token = jwt({ aal: "aal2", startedS: started });
    const r = (await callApi("GET", "/admin/me", { token })).json as {
      data: {
        session: { started_at: string; ends_at: string; max_hours: number };
      };
    };
    expect(r.data.session).toEqual({
      started_at: new Date(started * 1000).toISOString(),
      ends_at: new Date((started + 12 * 3600) * 1000).toISOString(),
      max_hours: 12,
    });
  });

  it("refuses resetting your own two-step sign-in, like the API", async () => {
    const callApi = await mockMode();
    const token = jwt({ aal: "aal2", email: "priya.ops@hearthly.local" });
    const r = await callApi(
      "POST",
      "/admin/staff/00000000-0000-4000-8000-0000000000aa/mfa-reset",
      { token },
    );
    expect(r).toMatchObject({
      status: 403,
      json: { error: { code: "CANNOT_RESET_OWN_MFA" } },
    });
  });

  it("staff invites: the link from the console log is accepted and the person becomes staff", async () => {
    const callApi = await mockMode();
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const token = jwt({ aal: "aal2", email: "priya.ops@hearthly.local" });
    const created = await callApi("POST", "/admin/staff/invites", {
      token,
      body: { email: "New.Person@hearthly.local", staff_role: "support" },
    });
    expect(created.status).toBe(200);
    // Nothing is logged; the link is in the mock outbox.
    expect(info).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
    info.mockRestore();
    log.mockRestore();
    const outbox = (await callApi("GET", "/admin/mock/outbox", { token }))
      .json as { data: { items: { to: string; text: string }[] } };
    expect(outbox.data.items[0].to).toBe("new.person@hearthly.local");
    const inviteToken = /#token=([A-Za-z0-9_-]{43})/.exec(
      outbox.data.items[0].text,
    )![1];

    expect(
      (
        await callApi("POST", "/admin/staff/invites", {
          token,
          body: { email: "new.person@hearthly.local", staff_role: "ops" },
        })
      ).json,
    ).toMatchObject({ error: { code: "INVITE_PENDING" } });

    const lookup = await callApi("POST", "/admin/auth/invite/lookup", {
      body: { token: inviteToken },
    });
    expect(lookup.json).toMatchObject({
      data: { email: "new.person@hearthly.local", staff_role: "support" },
    });
    const accepted = await callApi("POST", "/admin/auth/invite/accept", {
      body: {
        token: inviteToken,
        full_name: "New Person",
        password: "Long#Password1",
      },
    });
    expect(accepted.status).toBe(200);
    const staff = (await callApi("GET", "/admin/staff", { token })).json as {
      data: { items: { email: string }[] };
    };
    expect(staff.data.items.map((m) => m.email)).toContain(
      "new.person@hearthly.local",
    );
    const audit = (await callApi("GET", "/admin/audit-logs", { token }))
      .json as {
      data: { items: { action: string }[] };
    };
    expect(audit.data.items.slice(0, 2).map((a) => a.action)).toEqual([
      "admin.staff.invite_accepted",
      "admin.staff.invited",
    ]);
    // Used once.
    expect(
      (
        await callApi("POST", "/admin/auth/invite/lookup", {
          body: { token: inviteToken },
        })
      ).status,
    ).toBe(404);
  });

  it("keeps the two-step deadline like the API does", async () => {
    const callApi = await mockMode();
    const token = jwt({ aal: "aal2", email: "priya.ops@hearthly.local" });
    await callApi("PUT", "/admin/staff/two-step-policy", {
      token,
      body: { required_by: "2099-05-01" },
    });
    const read = (
      await callApi("GET", "/admin/staff/two-step-policy", { token })
    ).json as { data: { required_by: string } };
    expect(read.data.required_by).toBe("2099-05-01");
    const staff = (await callApi("GET", "/admin/staff", { token })).json as {
      data: {
        items: { mfa_enrolled: boolean; mfa_required_by: string | null }[];
      };
    };
    expect(
      staff.data.items
        .filter((m) => !m.mfa_enrolled)
        .map((m) => m.mfa_required_by),
    ).toEqual(["2099-05-01"]);
    const past = await callApi("PUT", "/admin/staff/two-step-policy", {
      token,
      body: { required_by: "2020-01-01" },
    });
    expect(past.status).toBe(400);
  });

  it("role changes: not your own; someone else's is recorded and signs them out", async () => {
    const callApi = await mockMode();
    const me = jwt({ aal: "aal2", email: "priya.ops@hearthly.local" });
    const own = await callApi(
      "PATCH",
      "/admin/staff/00000000-0000-4000-8000-0000000000aa",
      { token: me, body: { staff_role: "ops" } },
    );
    expect(own.json).toMatchObject({
      error: { code: "CANNOT_CHANGE_OWN_ROLE" },
    });
    const karan = jwt({
      aal: "aal2",
      email: "karan.ops@hearthly.local",
      startedS: Math.floor(Date.now() / 1000) - 60,
    });
    const changed = await callApi(
      "PATCH",
      "/admin/staff/00000000-0000-4000-8000-000000000130",
      { token: me, body: { staff_role: "finance" } },
    );
    expect(changed.json).toMatchObject({ data: { staff_role: "finance" } });
    expect((await callApi("GET", "/admin/me", { token: karan })).status).toBe(
      401,
    );
  });

  it("sign-out ends every session of the person, and open streams hear it", async () => {
    const callApi = await mockMode();
    const { mockSessionEvents } = await import("@/lib/api/mock");
    const startedS = Math.floor(Date.now() / 1000) - 60;
    const laptop = jwt({ aal: "aal2", email: "p@hearthly.local", startedS });
    const phone = jwt({ aal: "aal2", email: "p@hearthly.local", startedS });
    const stream = mockSessionEvents(laptop);
    const reader = stream.getReader();
    const decoder = new TextDecoder();
    let text = decoder.decode((await reader.read()).value);
    expect(text).toContain("event: ready");
    expect(
      (await callApi("POST", "/admin/auth/sign-out", { token: phone })).status,
    ).toBe(204);
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      text += decoder.decode(value);
    }
    expect(text).toContain("event: ended");
    expect(text).toContain('"revoked_because":"signed_out"');
    const me = await callApi("GET", "/admin/me", { token: laptop });
    expect(me).toMatchObject({
      status: 401,
      json: { error: { details: { reason: "session_revoked" } } },
    });
  });
});
