import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeStore } from "@/store";
import { sessionEnded } from "@/store/sessionSlice";
import {
  callsTo,
  mockApi,
  noContent,
  renderWithProviders,
} from "@/test/render";
import { AdminShell } from "./AdminShell";
import { SignOutButton } from "./SignOutButton";

const nav = vi.hoisted(() => ({ path: "/staff", replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: nav.replace }),
  usePathname: () => nav.path,
}));

beforeEach(() => {
  nav.path = "/staff";
  nav.replace.mockReset();
});

describe("SessionWatcher", () => {
  it("signs out, navigates once, and clears the ended state only on arrival", async () => {
    const fetchMock = mockApi({
      "POST /admin/auth/sign-out": () => noContent(),
    });
    const store = makeStore();
    const view = renderWithProviders(<div />, { store, watchSession: true });
    act(() => {
      store.dispatch(sessionEnded("forbidden"));
      store.dispatch(sessionEnded("expired")); // later reasons are ignored
    });
    await waitFor(() =>
      expect(nav.replace).toHaveBeenCalledWith("/login?error=forbidden"),
    );
    expect(callsTo(fetchMock, "POST", "/admin/auth/sign-out")).toHaveLength(1);
    expect(store.getState().session.ended).toEqual({ reason: "forbidden" }); // still leaving

    nav.path = "/login"; // the navigation happened
    view.rerender(<div />);
    await waitFor(() => expect(store.getState().session.ended).toBeNull());
    expect(nav.replace).toHaveBeenCalledTimes(1);
  });

  it("pressing Sign out signs out and goes to /login with a 'you signed out' note, not an error", async () => {
    const fetchMock = mockApi({
      "POST /admin/auth/sign-out": () => noContent(),
    });
    const store = makeStore();
    renderWithProviders(<SignOutButton />, { store, watchSession: true });
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    await waitFor(() =>
      expect(nav.replace).toHaveBeenCalledWith("/login?error=signed_out"),
    );
    expect(callsTo(fetchMock, "POST", "/admin/auth/sign-out")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Signing out" })).toBeDisabled();
  });

  it("signing out from the console does not turn into 'session expired'", async () => {
    // The shell is mounted while signing out; its /admin/me must not refetch, fail with
    // 401 (cookies gone) and re-route to /login?error=expired.
    let signedOut = false;
    const fetchMock = mockApi({
      "GET /admin/me": () =>
        signedOut
          ? {
              status: 401,
              body: { error: { code: "UNAUTHORIZED", message: "x" } },
            }
          : {
              status: 200,
              body: {
                data: {
                  profile: {
                    id: "u1",
                    full_name: "P",
                    email: "p@x.in",
                    role: "admin",
                  },
                  staff_role: "ops",
                  landing: "/dashboard",
                  access: ["dashboard"],
                },
              },
            },
      "POST /admin/auth/sign-out": () => {
        signedOut = true;
        return noContent();
      },
    });
    nav.path = "/dashboard";
    const store = makeStore();
    renderWithProviders(<AdminShell>page</AdminShell>, {
      store,
      watchSession: true,
    });
    await userEvent.click(
      await screen.findByRole("button", { name: "Sign out" }),
    );
    await waitFor(() =>
      expect(nav.replace).toHaveBeenCalledWith("/login?error=signed_out"),
    );
    await new Promise((r) => setTimeout(r, 200));
    expect(nav.replace).toHaveBeenCalledTimes(1);
    expect(callsTo(fetchMock, "GET", "/admin/me")).toHaveLength(1);
  });

  it.each([
    [
      { reason: "session_limit", hours: 10 },
      "/login?error=session_limit&hours=10",
    ],
    [
      { reason: "session_revoked", because: "mfa_reset" },
      "/login?error=session_revoked&because=mfa_reset",
    ],
    [{ reason: "expired" }, "/login?error=expired"],
  ] as const)(
    "signs out and explains %o on the sign-in page",
    async (end, url) => {
      const fetchMock = mockApi({
        "POST /admin/auth/sign-out": () => noContent(),
      });
      const store = makeStore();
      renderWithProviders(<div />, { store, watchSession: true });
      act(() => {
        store.dispatch(sessionEnded(end));
      });
      await waitFor(() => expect(nav.replace).toHaveBeenCalledWith(url));
      expect(callsTo(fetchMock, "POST", "/admin/auth/sign-out")).toHaveLength(
        1,
      );
    },
  );

  it("a pending two-step code goes back to the verify step without signing out", async () => {
    const fetchMock = mockApi({});
    const store = makeStore();
    renderWithProviders(<div />, { store, watchSession: true });
    act(() => {
      store.dispatch(sessionEnded("mfa"));
    });
    await waitFor(() =>
      expect(nav.replace).toHaveBeenCalledWith("/login/verify"),
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
