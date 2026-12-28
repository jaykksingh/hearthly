// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { jwt } from "@/test/tokens";
import { config, proxy } from "./proxy";

function run(path: string, cookies?: Record<string, string>) {
  const headers = new Headers();
  if (cookies) {
    headers.set(
      "cookie",
      Object.entries(cookies)
        .map(([k, v]) => `${k}=${v}`)
        .join("; "),
    );
  }
  const res = proxy(new NextRequest(`http://localhost${path}`, { headers }));
  const location = res.headers.get("location");
  return { redirect: location ? new URL(location).pathname : null, res };
}

const aal1 = { hearthly_at: jwt({ aal: "aal1" }), hearthly_rt: "rt" };
const aal2 = { hearthly_at: jwt({ aal: "aal2" }), hearthly_rt: "rt" };

describe("proxy (no network: routes on the session cookie only)", () => {
  it("sends people without a session to /login, and lets /login through", () => {
    expect(run("/dashboard").redirect).toBe("/login");
    expect(run("/login/verify").redirect).toBe("/login");
    expect(run("/login").redirect).toBeNull();
    expect(run("/login?error=forbidden").redirect).toBeNull();
  });

  it("always lets the invite page through, with or without a session, and leaves cookies alone", () => {
    for (const cookies of [undefined, aal1, aal2]) {
      const { redirect, res } = run("/invite", cookies);
      expect(redirect).toBeNull();
      expect(res.headers.getSetCookie()).toEqual([]);
    }
    expect(run("/invitex").redirect).toBe("/login");
  });

  it("keeps a pending two-step session on the verify step, but lets it reach /login", () => {
    expect(run("/dashboard", aal1).redirect).toBe("/login/verify");
    expect(run("/", aal1).redirect).toBe("/login/verify");
    expect(run("/login/verify", aal1).redirect).toBeNull();
    expect(run("/login", aal1).redirect).toBeNull();
  });

  it("sends a signed-in person away from the sign-in pages", () => {
    expect(run("/login", aal2).redirect).toBe("/");
    expect(run("/login/verify", aal2).redirect).toBe("/");
    expect(run("/staff", aal2).redirect).toBeNull();
  });

  it("ends a session 12 hours after sign-in: cookies cleared, the sign-in page says why", () => {
    const old = {
      hearthly_at: jwt({
        aal: "aal2",
        startedS: Math.floor(Date.now() / 1000) - 13 * 3600,
      }),
      hearthly_rt: "rt",
    };
    const { res } = run("/dashboard", old);
    const location = new URL(res.headers.get("location")!);
    expect(location.pathname + location.search).toBe(
      "/login?error=session_limit&hours=12",
    );
    expect(res.headers.getSetCookie().join()).toMatch(/hearthly_at=;/);
    const almost = {
      hearthly_at: jwt({
        aal: "aal2",
        startedS: Math.floor(Date.now() / 1000) - 11 * 3600,
      }),
      hearthly_rt: "rt",
    };
    expect(run("/dashboard", almost).redirect).toBeNull();
  });

  it("clears a cookie that is not a session", () => {
    const { redirect, res } = run("/dashboard", {
      hearthly_at: "garbage",
      hearthly_rt: "rt",
    });
    expect(redirect).toBe("/login");
    expect(res.headers.getSetCookie().join()).toMatch(/hearthly_at=;/);
  });

  it("does not run on the /bff API route or static assets", () => {
    const re = new RegExp(`^${config.matcher[0]}$`);
    expect(re.test("/bff/admin/me")).toBe(false);
    expect(re.test("/_next/static/x.js")).toBe(false);
    expect(re.test("/dashboard")).toBe(true);
  });
});
