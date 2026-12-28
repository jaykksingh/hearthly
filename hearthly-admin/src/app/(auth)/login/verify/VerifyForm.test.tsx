import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  callsTo,
  fail,
  mockApi,
  noContent,
  ok,
  renderWithProviders,
} from "@/test/render";

const nav = vi.hoisted(() => ({ path: "/login/verify" }));
const replace = vi.hoisted(() =>
  vi.fn((to: string) => {
    nav.path = to.split("?")[0];
  }),
);
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh: vi.fn() }),
  usePathname: () => nav.path,
}));

import { VerifyForm } from "./VerifyForm";

const me = {
  profile: {
    id: "u1",
    full_name: "Asha Verma",
    email: "a@x.in",
    role: "admin",
  },
  staff_role: "verification",
  landing: "/verification",
  access: ["dashboard", "workers", "verification"],
};
const enrolment = {
  factor_id: "f-new",
  qr_code: "data:image/svg+xml;utf8,<svg/>",
  secret: "ABCD EFGH",
  expires_at: "2026-11-12T10:15:00Z",
};

type Routes = Parameters<typeof mockApi>[0];
function api(enrolled: boolean, overrides: Routes = {}) {
  return mockApi({
    "GET /admin/auth/mfa": () => ok({ enrolled }),
    "POST /admin/auth/mfa/enrol": () => ok(enrolment),
    "POST /admin/auth/mfa/verify": ({ body }) =>
      (body as { code: string }).code === "123456"
        ? ok({ staff_role: "verification", landing: "/verification" })
        : fail(400, "MFA_INVALID_CODE", "That code is not right.", {
            attempts_left: 4,
          }),
    "GET /admin/me": () => ok(me),
    "POST /admin/auth/sign-out": () => noContent(),
    ...overrides,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  nav.path = "/login/verify";
});

const type = async (code: string) => {
  await userEvent.click(await screen.findByLabelText("Digit 1"));
  await userEvent.keyboard(code);
};

describe("VerifyForm (ADM-AUTH-02)", () => {
  it("challenges an enrolled admin, plays the success state and lands on the role page", async () => {
    const fetchMock = api(true);
    renderWithProviders(<VerifyForm />);
    expect(
      await screen.findByText("Enter your 6-digit code"),
    ).toBeInTheDocument();
    await type("123456");
    expect(await screen.findByText(/Code accepted/)).toBeInTheDocument();
    expect(screen.getByLabelText("Digit 6")).toHaveClass("border-leaf");
    // Navigation waits for the success wave (~0.6 s) on purpose.
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/verification"), {
      timeout: 3000,
    });
    expect(
      callsTo(fetchMock, "POST", "/admin/auth/mfa/verify")[0].body,
    ).toEqual({ code: "123456" });
    expect(callsTo(fetchMock, "POST", "/admin/auth/mfa/enrol")).toHaveLength(0);
    expect(
      await screen.findByText("Signed in. Welcome back, Asha."),
    ).toBeInTheDocument();
  });

  it("first sign-in: shows the QR code and key from the API, then verifies the new authenticator", async () => {
    const fetchMock = api(false);
    renderWithProviders(<VerifyForm />);
    expect(
      await screen.findByText("Set up your authenticator"),
    ).toBeInTheDocument();
    expect(
      await screen.findByAltText("QR code for your authenticator app"),
    ).toHaveAttribute("src", enrolment.qr_code);
    expect(screen.getByText("ABCD EFGH")).toBeInTheDocument();
    await type("123456");
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/verification"), {
      timeout: 3000,
    });
    expect(callsTo(fetchMock, "POST", "/admin/auth/mfa/enrol")).toHaveLength(1);
  });

  it("a reload (or React's double mount) asks for the enrolment once and shows the same QR code", async () => {
    const fetchMock = api(false);
    const first = renderWithProviders(
      <StrictMode>
        <VerifyForm />
      </StrictMode>,
    );
    await screen.findByText("ABCD EFGH");
    expect(callsTo(fetchMock, "POST", "/admin/auth/mfa/enrol")).toHaveLength(1);
    first.unmount();

    // Page reload: a new store, same server-side enrolment.
    renderWithProviders(<VerifyForm />);
    expect(await screen.findByText("ABCD EFGH")).toBeInTheDocument();
    expect(
      screen.getByAltText("QR code for your authenticator app"),
    ).toHaveAttribute("src", enrolment.qr_code);
  });

  it("wrong code: shows tries left, clears and shakes the boxes", async () => {
    api(true);
    renderWithProviders(<VerifyForm />);
    await type("000000");
    expect(
      await screen.findByText("That code is not right."),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/4 tries left before two-step sign-in locks/),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Digit 1")).toHaveValue("");
    expect(screen.getByLabelText("Digit 1")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(replace).not.toHaveBeenCalled();
  });

  it("locked after too many wrong codes: the boxes are disabled", async () => {
    api(true, {
      "POST /admin/auth/mfa/verify": () =>
        fail(423, "MFA_LOCKED", "Locked", {
          locked_until: new Date(Date.now() + 15 * 60_000).toISOString(),
        }),
    });
    renderWithProviders(<VerifyForm />);
    await type("000000");
    expect(
      await screen.findByText("Too many wrong codes."),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByLabelText("Digit 1")).toBeDisabled(),
    );
    expect(
      screen.getByRole("button", { name: /^Try again in 1[45]:\d\d$/ }),
    ).toBeDisabled();
  });

  it("a code that was already used gets a clear message (not an error page)", async () => {
    api(true, {
      "POST /admin/auth/mfa/verify": () =>
        fail(400, "MFA_CODE_USED", "Already used."),
    });
    renderWithProviders(<VerifyForm />);
    await type("123456");
    expect(
      await screen.findByText("That code was already used."),
    ).toBeInTheDocument();
    expect(screen.getByText(/Wait for the next code/)).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("a rate limit counts down on the Verify button, then code entry comes back", async () => {
    const fetchMock = api(true, {
      "POST /admin/auth/mfa/verify": () =>
        fail(429, "RATE_LIMITED", "x", { retry_after_s: 2 }),
    });
    renderWithProviders(<VerifyForm />);
    await type("123456");
    expect(await screen.findByText("Too many tries.")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Try again in 0:02" }),
    ).toBeDisabled();
    expect(screen.getByLabelText("Digit 1")).toBeDisabled();
    await screen.findByRole("button", { name: "Try again in 0:01" });
    await screen.findByRole(
      "button",
      { name: "Verify and sign in" },
      { timeout: 3000 },
    );
    expect(screen.getByLabelText("Digit 1")).toBeEnabled();
    expect(callsTo(fetchMock, "POST", "/admin/auth/mfa/verify")).toHaveLength(
      1,
    );
  });

  it("audit failure keeps the person out: error shown, no navigation", async () => {
    api(true, {
      "POST /admin/auth/mfa/verify": () =>
        fail(500, "INTERNAL_SERVER_ERROR", "Something went wrong. Try again."),
    });
    renderWithProviders(<VerifyForm />);
    await type("123456");
    expect(
      await screen.findByText(/Could not finish signing in/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Code accepted/)).not.toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("an expired set-up fetches a fresh enrolment", async () => {
    let enrolCalls = 0;
    api(false, {
      "POST /admin/auth/mfa/enrol": () => {
        enrolCalls++;
        return ok({ ...enrolment, secret: `KEY${enrolCalls}` });
      },
      "POST /admin/auth/mfa/verify": () =>
        fail(409, "MFA_NOT_ENROLLED", "Set up your authenticator first."),
    });
    renderWithProviders(<VerifyForm />);
    await screen.findByText("KEY1");
    await type("123456");
    expect(await screen.findByText("KEY2")).toBeInTheDocument();
  });

  it("someone removed from staff before the code step is signed out", async () => {
    const fetchMock = api(true, {
      "POST /admin/auth/mfa/verify": () => fail(403, "FORBIDDEN", "No access."),
    });
    renderWithProviders(<VerifyForm />, { watchSession: true });
    await type("123456");
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/login?error=forbidden"),
    );
    expect(callsTo(fetchMock, "POST", "/admin/auth/sign-out")).toHaveLength(1);
  });

  it("staff role removed right after the code: signed out to /login?error=forbidden, no landing", async () => {
    const fetchMock = api(true, {
      "GET /admin/me": () => fail(403, "FORBIDDEN", "No access."),
    });
    renderWithProviders(<VerifyForm />, { watchSession: true });
    await type("123456");
    await waitFor(
      () => expect(replace).toHaveBeenCalledWith("/login?error=forbidden"),
      {
        timeout: 3000,
      },
    );
    await new Promise((r) => setTimeout(r, 800)); // past the success wave
    expect(replace).toHaveBeenCalledTimes(1);
    expect(callsTo(fetchMock, "POST", "/admin/auth/sign-out")).toHaveLength(1);
  });

  it("does not navigate after the watcher has already signed out and arrived at /login", async () => {
    // Production timing: sign-out + navigation + arrival finish before the success wave.
    api(true, { "GET /admin/me": () => fail(403, "FORBIDDEN", "No access.") });
    const view = renderWithProviders(<VerifyForm />, { watchSession: true });
    await type("123456");
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/login?error=forbidden"),
    );
    view.rerender(<VerifyForm />); // the watcher sees it has arrived and clears its state
    await new Promise((r) => setTimeout(r, 900)); // past the success wave
    expect(replace).toHaveBeenCalledTimes(1);
  });

  it("shows a retry banner when the two-step state cannot load", async () => {
    let calls = 0;
    api(true, {
      "GET /admin/auth/mfa": () =>
        ++calls === 1
          ? fail(500, "INTERNAL_SERVER_ERROR", "Network down")
          : ok({ enrolled: true }),
    });
    renderWithProviders(<VerifyForm />);
    expect(await screen.findByText("Network down")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(
      await screen.findByText("Enter your 6-digit code"),
    ).toBeInTheDocument();
  });

  it("offers signing in with another account (signs out, back to /login)", async () => {
    const fetchMock = api(true);
    renderWithProviders(<VerifyForm />, { watchSession: true });
    await userEvent.click(
      await screen.findByRole("button", {
        name: "Not you? Sign in with another account",
      }),
    );
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/login?error=signed_out"),
    );
    expect(callsTo(fetchMock, "POST", "/admin/auth/sign-out")).toHaveLength(1);
  });

  it("uses the marigold Verify button", async () => {
    api(true);
    renderWithProviders(<VerifyForm />);
    expect(
      await screen.findByRole("button", { name: "Verify and sign in" }),
    ).toHaveClass("bg-marigold");
  });
});
