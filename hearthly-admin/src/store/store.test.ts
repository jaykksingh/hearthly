import { afterEach, describe, expect, it, vi } from "vitest";
import { callsTo, fail, mockApi, noContent, ok } from "@/test/render";
import { makeStore } from "./index";
import { apiErrorMessage, hearthlyApi } from "./api";
import { sessionEnded, signInUrlFor } from "./sessionSlice";
import { toastDismissed, toastShown } from "./uiSlice";

afterEach(() => vi.unstubAllGlobals());

describe("hearthlyApi base query", () => {
  it("calls the same-origin /bff route (never the API or Supabase directly)", async () => {
    const fetchMock = mockApi({
      "GET /admin/me": () => ok({ staff_role: "ops", landing: "/dashboard" }),
    });
    const store = makeStore();
    const me = await store
      .dispatch(hearthlyApi.endpoints.getMe.initiate())
      .unwrap();
    expect(me).toMatchObject({ landing: "/dashboard" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("/bff/admin/me");
    expect(new Headers(init?.headers).get("Authorization")).toBeNull(); // cookies, not tokens
  });

  it("stores 204 as null and serialises { error } with code and details", async () => {
    mockApi({
      "POST /admin/staff/u1/mfa-reset": () => noContent(),
      "POST /admin/auth/sign-in": () =>
        fail(401, "INVALID_CREDENTIALS", "Wrong", { attempts_left: 2 }),
    });
    const store = makeStore();
    await expect(
      store
        .dispatch(hearthlyApi.endpoints.resetStaffMfa.initiate("u1"))
        .unwrap(),
    ).resolves.toBeNull();
    const err = await store
      .dispatch(
        hearthlyApi.endpoints.signIn.initiate({
          email: "a@b.in",
          password: "x",
        }),
      )
      .unwrap()
      .catch((e: unknown) => e);
    expect(err).toEqual({
      status: 401,
      code: "INVALID_CREDENTIALS",
      message: "Wrong",
      details: { attempts_left: 2 },
    });
    expect(apiErrorMessage(err)).toBe("Wrong");
    expect(store.getState().session.ended).toBeNull(); // form errors never end the session
  });

  it("hides raw validation messages and maps network failures", async () => {
    mockApi({
      "GET /admin/me": () =>
        fail(400, "VALIDATION_FAILED", "Unexpected token < in JSON"),
    });
    const store = makeStore();
    const err = await store
      .dispatch(hearthlyApi.endpoints.getMe.initiate())
      .unwrap()
      .catch((e) => e);
    expect(err.message).not.toMatch(/token/);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fail")));
    const down = await store
      .dispatch(hearthlyApi.endpoints.listStaff.initiate())
      .unwrap()
      .catch((e) => e);
    expect(down.code).toBe("NETWORK_ERROR");
  });

  it.each([
    ["getMe", "FORBIDDEN", 403, "forbidden"],
    ["getMe", "UNAUTHORIZED", 401, "expired"],
    ["listStaff", "UNAUTHORIZED", 401, "expired"],
    ["listStaff", "NOT_ADMIN", 403, "forbidden"],
    ["getMe", "MFA_REQUIRED", 403, "mfa"],
    ["getMfaStatus", "FORBIDDEN", 403, "forbidden"], // removed before the code step
    ["listStaff", "FORBIDDEN", 403, null], // a page the role cannot use, not a dead session
  ] as const)(
    "%s answering %s ends the session as %s",
    async (endpoint, code, status, expected) => {
      mockApi({
        "GET /admin/me": () => fail(status, code),
        "GET /admin/staff": () => fail(status, code),
        "GET /admin/auth/mfa": () => fail(status, code),
      });
      const store = makeStore();
      const request =
        endpoint === "getMe"
          ? store.dispatch(hearthlyApi.endpoints.getMe.initiate())
          : endpoint === "getMfaStatus"
            ? store.dispatch(hearthlyApi.endpoints.getMfaStatus.initiate())
            : store.dispatch(hearthlyApi.endpoints.listStaff.initiate());
      await request.unwrap().catch(() => {});
      expect(store.getState().session.ended?.reason ?? null).toBe(expected);
    },
  );

  it("keeps why the API ended the session: the time limit (with its hours) or a revoke", async () => {
    mockApi({
      "GET /admin/me": () =>
        fail(401, "UNAUTHORIZED", "Signed out after 10 hours.", {
          reason: "session_limit",
          max_hours: 10,
        }),
      "GET /admin/staff": () =>
        fail(401, "UNAUTHORIZED", "Signed out by an admin.", {
          reason: "session_revoked",
          revoked_because: "mfa_reset",
        }),
    });
    const limit = makeStore();
    await limit
      .dispatch(hearthlyApi.endpoints.getMe.initiate())
      .unwrap()
      .catch(() => {});
    expect(limit.getState().session.ended).toEqual({
      reason: "session_limit",
      hours: 10,
    });
    const revoked = makeStore();
    await revoked
      .dispatch(hearthlyApi.endpoints.listStaff.initiate())
      .unwrap()
      .catch(() => {});
    expect(revoked.getState().session.ended).toEqual({
      reason: "session_revoked",
      because: "mfa_reset",
    });
  });

  it("signInUrlFor carries the reason, hours and cause to the sign-in page", () => {
    expect(signInUrlFor({ reason: "session_limit", hours: 10 })).toBe(
      "/login?error=session_limit&hours=10",
    );
    expect(
      signInUrlFor({ reason: "session_revoked", because: "mfa_reset" }),
    ).toBe("/login?error=session_revoked&because=mfa_reset");
    expect(signInUrlFor({ reason: "mfa" })).toBe("/login/verify");
    expect(signInUrlFor({ reason: "forbidden" })).toBe(
      "/login?error=forbidden",
    );
  });

  it("the first reason wins", () => {
    const store = makeStore();
    store.dispatch(sessionEnded({ reason: "session_limit", hours: 12 }));
    store.dispatch(sessionEnded("expired"));
    expect(store.getState().session.ended).toEqual({
      reason: "session_limit",
      hours: 12,
    });
  });

  it("asks for the MFA enrolment once even when several components mount at once", async () => {
    const fetchMock = mockApi({
      "POST /admin/auth/mfa/enrol": () =>
        ok({ factor_id: "f", qr_code: "", secret: "S", expires_at: "x" }),
    });
    const store = makeStore();
    await Promise.all([
      store.dispatch(hearthlyApi.endpoints.getMfaEnrolment.initiate()),
      store.dispatch(hearthlyApi.endpoints.getMfaEnrolment.initiate()),
    ]);
    expect(callsTo(fetchMock, "POST", "/admin/auth/mfa/enrol")).toHaveLength(1);
  });
});

describe("ui slice (toasts)", () => {
  it("adds and dismisses toasts, keeping at most four", () => {
    const store = makeStore();
    for (let i = 0; i < 6; i++)
      store.dispatch(toastShown({ message: `t${i}` }));
    const toasts = store.getState().ui.toasts;
    expect(toasts.map((t) => t.message)).toEqual(["t2", "t3", "t4", "t5"]);
    store.dispatch(toastDismissed(toasts[0].id));
    expect(store.getState().ui.toasts).toHaveLength(3);
    expect(toasts[0]).toMatchObject({ tone: "info", durationMs: 4500 });
  });
});
