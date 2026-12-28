import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { callsTo, fail, mockApi, ok, renderWithProviders } from "@/test/render";

const replace = vi.hoisted(() => vi.fn());
const search = vi.hoisted(() => ({ value: "" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(search.value),
}));

import { LoginForm } from "./LoginForm";

async function submit(email: string, password: string) {
  if (email) await userEvent.type(screen.getByLabelText("Work email"), email);
  if (password)
    await userEvent.type(screen.getByLabelText("Password"), password);
  await userEvent.click(screen.getByRole("button", { name: "Continue" }));
}

beforeEach(() => {
  vi.clearAllMocks();
  search.value = "";
});

describe("LoginForm (ADM-AUTH-01)", () => {
  it("signs in through the API (session kept in cookies by /bff) and goes to the two-step step", async () => {
    const fetchMock = mockApi({
      "POST /admin/auth/sign-in": () =>
        ok({
          mfa: { enrolled: false },
          staff_role: "ops",
          landing: "/dashboard",
        }),
    });
    renderWithProviders(<LoginForm />);
    await submit("priya@hearthly.in", "pw");

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/login/verify"));
    const [call] = callsTo(fetchMock, "POST", "/admin/auth/sign-in");
    expect(call.body).toEqual({ email: "priya@hearthly.in", password: "pw" });
    expect(fetchMock).toHaveBeenCalledTimes(1); // nothing else: no Supabase, no token handling
  });

  it("shows tries left on a wrong password and keeps what was typed", async () => {
    mockApi({
      "POST /admin/auth/sign-in": () =>
        fail(401, "INVALID_CREDENTIALS", "Wrong", { attempts_left: 3 }),
    });
    renderWithProviders(<LoginForm />);
    await submit("priya@hearthly.in", "bad");
    expect(
      await screen.findByText(
        "Wrong email or password. 3 tries left before sign-in locks for 15 minutes.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(screen.getByLabelText("Work email")).toHaveValue(
      "priya@hearthly.in",
    );
    expect(replace).not.toHaveBeenCalled();
  });

  it("shows the lockout with the unlock time and disables Continue", async () => {
    const lockedUntil = new Date(Date.now() + 15 * 60_000).toISOString();
    mockApi({
      "POST /admin/auth/sign-in": () =>
        fail(423, "ACCOUNT_LOCKED", "Locked", { locked_until: lockedUntil }),
    });
    renderWithProviders(<LoginForm />);
    await submit("priya@hearthly.in", "bad");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Account locked.");
    expect(alert).toHaveTextContent(
      /Try again after \d{1,2}:\d{2} (AM|PM) IST/,
    );
    // The button counts down to the unlock and stays disabled until then.
    const button = screen.getByRole("button", {
      name: /^Try again in 1[45]:\d\d$/,
    });
    expect(button).toBeDisabled();
  });

  it("a rate limit counts down on the button, then Continue comes back", async () => {
    const fetchMock = mockApi({
      "POST /admin/auth/sign-in": () =>
        fail(429, "RATE_LIMITED", "x", { retry_after_s: 2 }),
    });
    renderWithProviders(<LoginForm />);
    await submit("priya@hearthly.in", "pw");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Too many sign-in attempts.",
    );
    const counting = screen.getByRole("button", { name: "Try again in 0:02" });
    expect(counting).toBeDisabled();
    await screen.findByRole("button", { name: "Try again in 0:01" });
    const back = await screen.findByRole(
      "button",
      { name: "Continue" },
      { timeout: 3000 },
    );
    expect(back).toBeEnabled();
    expect(callsTo(fetchMock, "POST", "/admin/auth/sign-in")).toHaveLength(1);
  });

  it("a rate limit of several minutes shows minutes and seconds", async () => {
    mockApi({
      "POST /admin/auth/sign-in": () =>
        fail(429, "RATE_LIMITED", "x", { retry_after_s: 120 }),
    });
    renderWithProviders(<LoginForm />);
    await submit("priya@hearthly.in", "pw");
    expect(
      await screen.findByRole("button", { name: /^Try again in (2:00|1:59)$/ }),
    ).toBeDisabled();
  });

  it("reports a non-admin account", async () => {
    mockApi({ "POST /admin/auth/sign-in": () => fail(403, "NOT_ADMIN", "x") });
    renderWithProviders(<LoginForm />);
    await submit("customer@x.in", "pw");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This account does not have admin access.",
    );
  });

  it("reports a server it cannot reach", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fail")));
    renderWithProviders(<LoginForm />);
    await submit("priya@hearthly.in", "pw");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Could not reach the server/,
    );
  });

  it("validates empty fields without calling the API", async () => {
    const fetchMock = mockApi({});
    renderWithProviders(<LoginForm />);
    await submit("", "");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Enter your email and password.",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    [
      "error=forbidden",
      "alert",
      "This account does not have admin access any more.",
    ],
    ["error=expired", "status", "Your session is no longer valid"],
    [
      "error=session_limit&hours=10",
      "status",
      "admin sessions last 10 hours from sign-in",
    ],
    [
      "error=session_revoked&because=mfa_reset",
      "status",
      "A super admin reset your two-step sign-in",
    ],
    ["error=signed_out", "status", "You signed out"],
  ] as const)(
    "explains why the app signed you out (?%s)",
    (query, role, text) => {
      search.value = query;
      mockApi({});
      renderWithProviders(<LoginForm />);
      const banner = screen
        .getAllByRole(role)
        .find((el) => el.textContent?.includes(text));
      expect(banner).toBeDefined();
    },
  );

  it("a new attempt replaces the sign-out notice with its own result", async () => {
    search.value = "error=session_limit&hours=12";
    mockApi({
      "POST /admin/auth/sign-in": () =>
        fail(401, "INVALID_CREDENTIALS", "x", { attempts_left: 4 }),
    });
    renderWithProviders(<LoginForm />);
    expect(screen.getByText(/12 hours/)).toBeInTheDocument();
    await submit("priya@hearthly.in", "bad");
    await screen.findByText(/4 tries left/);
    expect(screen.queryByText(/12 hours/)).toBeNull();
  });

  it("the eye button shows and hides the password, and keeps it", async () => {
    renderWithProviders(<LoginForm />);
    const field = screen.getByLabelText("Password");
    await userEvent.type(field, "Secret#Pass1");
    expect(field).toHaveAttribute("type", "password");

    const show = screen.getByRole("button", { name: "Show password" });
    expect(show).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(show);
    expect(field).toHaveAttribute("type", "text");
    expect(field).toHaveValue("Secret#Pass1");
    const hide = screen.getByRole("button", { name: "Hide password" });
    expect(hide).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(hide);
    expect(field).toHaveAttribute("type", "password");
    // A toggle, not a submit.
    expect(replace).not.toHaveBeenCalled();
  });
});
