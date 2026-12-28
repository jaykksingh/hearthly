import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  callsTo,
  fail,
  mockApi,
  noContent,
  ok,
  renderWithProviders,
} from "@/test/render";

const replace = vi.hoisted(() => vi.fn());
const nav = vi.hoisted(() => ({ path: "/dashboard" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh: vi.fn(), push: vi.fn() }),
  usePathname: () => nav.path,
}));

import { Landing as Home } from "@/components/Landing";
import { AdminShell } from "./AdminShell";

const me = {
  profile: {
    id: "u1",
    full_name: "Priya Nair",
    email: "p@x.in",
    role: "admin",
  },
  staff_role: "super_admin",
  landing: "/dashboard",
  access: ["dashboard", "verification", "staff"],
};

beforeEach(() => {
  vi.clearAllMocks();
  nav.path = "/dashboard";
});

describe("session ending (the /admin/me redirect loop)", () => {
  it("staff role removed: signs out once, clears the session and goes to /login?error=forbidden", async () => {
    const fetchMock = mockApi({
      "GET /admin/me": () =>
        fail(403, "FORBIDDEN", "You do not have access to this."),
      "POST /admin/auth/sign-out": () => noContent(),
    });
    renderWithProviders(<AdminShell>page</AdminShell>, { watchSession: true });
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/login?error=forbidden"),
    );
    // Sign-out (which clears the cookies the proxy reads) happened before navigating.
    const signOut = fetchMock.mock.calls.findIndex(
      ([u, i]) =>
        String(u) === "/bff/admin/auth/sign-out" && i?.method === "POST",
    );
    expect(signOut).toBeGreaterThan(-1);
    // No loop: one /admin/me call, one sign-out, one navigation.
    await new Promise((r) => setTimeout(r, 200));
    expect(callsTo(fetchMock, "GET", "/admin/me")).toHaveLength(1);
    expect(callsTo(fetchMock, "POST", "/admin/auth/sign-out")).toHaveLength(1);
    expect(replace).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("page")).not.toBeInTheDocument();
  });

  it("the landing page handles it the same way", async () => {
    mockApi({
      "GET /admin/me": () => fail(403, "FORBIDDEN", "x"),
      "POST /admin/auth/sign-out": () => noContent(),
    });
    renderWithProviders(<Home />, { watchSession: true });
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/login?error=forbidden"),
    );
  });

  it("expired session: signs out and goes to /login?error=expired", async () => {
    mockApi({
      "GET /admin/me": () => fail(401, "UNAUTHORIZED", "Sign in to continue."),
      "POST /admin/auth/sign-out": () => noContent(),
    });
    renderWithProviders(<AdminShell>page</AdminShell>, { watchSession: true });
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/login?error=expired"),
    );
  });

  it("two-step code pending: goes to /login/verify without signing out", async () => {
    const fetchMock = mockApi({
      "GET /admin/me": () => fail(403, "MFA_REQUIRED", "x"),
    });
    renderWithProviders(<AdminShell>page</AdminShell>, { watchSession: true });
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/login/verify"));
    expect(callsTo(fetchMock, "POST", "/admin/auth/sign-out")).toHaveLength(0);
  });

  it("other failures show a retry banner instead of signing out", async () => {
    let calls = 0;
    mockApi({
      "GET /admin/me": () =>
        ++calls === 1 ? fail(500, "INTERNAL_SERVER_ERROR", "API down") : ok(me),
      "GET /admin/verification": () =>
        ok({ items: [], total: 3, page: 1, page_size: 1 }),
    });
    renderWithProviders(<AdminShell>page</AdminShell>, { watchSession: true });
    expect(
      await screen.findByText(/Could not load your admin session/),
    ).toBeInTheDocument();
    screen.getByRole("button", { name: "Retry" }).click();
    expect(await screen.findByText("page")).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });
});

describe("AdminShell", () => {
  it("renders the page with the person, and the verification badge from the shared cache", async () => {
    mockApi({
      "GET /admin/me": () => ok(me),
      "GET /admin/verification": () =>
        ok({ items: [], total: 9, page: 1, page_size: 1 }),
    });
    renderWithProviders(<AdminShell>page</AdminShell>, { watchSession: true });
    expect(await screen.findByText("page")).toBeInTheDocument();
    expect(screen.getByText("Priya Nair")).toBeInTheDocument();
    expect(await screen.findByText("9")).toBeInTheDocument();
  });

  it("lands the signed-in person on their role's page", async () => {
    mockApi({
      "GET /admin/me": () =>
        ok({ ...me, staff_role: "finance", landing: "/payments" }),
    });
    renderWithProviders(<Home />, { watchSession: true });
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/payments"));
  });
});

describe("pages wait for /admin/me (ADM-AUTH-03)", () => {
  it("does not render the page before /admin/me has answered", async () => {
    let answer: (v: { status: number; body: unknown }) => void = () => {};
    mockApi({
      "GET /admin/me": () => new Promise((r) => (answer = r)),
      "GET /admin/verification": () =>
        ok({ items: [], total: 0, page: 1, page_size: 1 }),
    });
    renderWithProviders(<AdminShell>page</AdminShell>);
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByText("page")).not.toBeInTheDocument();
    expect(
      screen.getByRole("status", { name: "Loading the console" }),
    ).toBeInTheDocument();
    answer(ok(me));
    expect(await screen.findByText("page")).toBeInTheDocument();
  });

  it("a route the role cannot use shows the message, and the page never mounts or calls the API", async () => {
    nav.path = "/verification";
    const fetchMock = mockApi({
      "GET /admin/me": () =>
        ok({ ...me, staff_role: "ops", access: ["dashboard", "dispatch"] }),
    });
    const Page = () => {
      throw new Error("the page must not render");
    };
    renderWithProviders(
      <AdminShell>
        <Page />
      </AdminShell>,
    );
    expect(
      await screen.findByText("You do not have access to this page"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Your role \(Ops\) cannot use this part/),
    ).toBeInTheDocument();
    // Only the shell's own calls: /admin/me and its session event stream.
    expect(
      fetchMock.mock.calls
        .map(([u]) => String(u))
        .filter((u) => u !== "/bff/admin/auth/session/events"),
    ).toEqual(["/bff/admin/me"]);
  });

  it("does not poll /admin/me: one call across navigation, window focus and reconnect", async () => {
    const fetchMock = mockApi({
      "GET /admin/me": () => ok(me),
      "GET /admin/verification": () =>
        ok({ items: [], total: 0, page: 1, page_size: 1 }),
    });
    const view = renderWithProviders(<AdminShell>page</AdminShell>, {
      watchSession: true,
    });
    expect(await screen.findByText("page")).toBeInTheDocument();
    nav.path = "/verification";
    view.rerender(<AdminShell>page</AdminShell>);
    window.dispatchEvent(new Event("focus"));
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("online"));
    await new Promise((r) => setTimeout(r, 300));
    expect(callsTo(fetchMock, "GET", "/admin/me")).toHaveLength(1);
  });

  it("signs out when the session reaches its time limit, without asking the API, and says why", async () => {
    const now = Date.now();
    const fetchMock = mockApi({
      "GET /admin/me": () =>
        ok({
          ...me,
          session: {
            started_at: new Date(now - 10 * 3_600_000).toISOString(),
            ends_at: new Date(now + 400).toISOString(),
            max_hours: 10,
          },
        }),
      "GET /admin/verification": () =>
        ok({ items: [], total: 0, page: 1, page_size: 1 }),
      "POST /admin/auth/sign-out": () => noContent(),
    });
    renderWithProviders(<AdminShell>page</AdminShell>, { watchSession: true });
    expect(await screen.findByText("page")).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith(
        "/login?error=session_limit&hours=10",
      ),
    );
    expect(callsTo(fetchMock, "GET", "/admin/me")).toHaveLength(1);
    expect(callsTo(fetchMock, "POST", "/admin/auth/sign-out")).toHaveLength(1);
    expect(replace).toHaveBeenCalledTimes(1);
  });

  it("a session already past its limit ends straight away", async () => {
    mockApi({
      "GET /admin/me": () =>
        ok({
          ...me,
          session: {
            started_at: new Date(Date.now() - 13 * 3_600_000).toISOString(),
            ends_at: new Date(Date.now() - 3_600_000).toISOString(),
            max_hours: 12,
          },
        }),
      "GET /admin/verification": () =>
        ok({ items: [], total: 0, page: 1, page_size: 1 }),
      "POST /admin/auth/sign-out": () => noContent(),
    });
    renderWithProviders(<AdminShell>page</AdminShell>, { watchSession: true });
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith(
        "/login?error=session_limit&hours=12",
      ),
    );
  });
});
