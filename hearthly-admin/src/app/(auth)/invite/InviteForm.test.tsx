import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { callsTo, fail, mockApi, ok, renderWithProviders } from "@/test/render";
import { InviteForm, tokenFromHash, validateAcceptForm } from "./InviteForm";

const TOKEN = "A".repeat(20) + "b_c-" + "9".repeat(19); // 43 base64url characters

const lookup = {
  email: "nisha@hearthly.local",
  staff_role: "finance",
  expires_at: "2026-11-19T10:00:00.000Z",
  invited_by_name: "Priya Nair",
};

let fetchMock: ReturnType<typeof mockApi>;
beforeEach(() => {
  window.history.replaceState(null, "", `/invite#token=${TOKEN}`);
  fetchMock = mockApi({
    "POST /admin/auth/invite/lookup": () => ok(lookup),
    "POST /admin/auth/invite/accept": () => ({
      status: 201,
      body: { data: { email: lookup.email, staff_role: "finance" } },
    }),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

async function fill(name: string, password: string, confirm = password) {
  if (name) await userEvent.type(screen.getByLabelText("Your name"), name);
  if (password)
    await userEvent.type(screen.getByLabelText("Password"), password);
  if (confirm)
    await userEvent.type(screen.getByLabelText("Password again"), confirm);
}

describe("invite page", () => {
  it("shows who invited you and as what, then creates the account", async () => {
    renderWithProviders(<InviteForm />);
    expect(
      await screen.findByText(/Priya Nair invited you as Finance/),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Work email")).toHaveValue(
      "nisha@hearthly.local",
    );
    expect(
      callsTo(fetchMock, "POST", "/admin/auth/invite/lookup")[0].body,
    ).toEqual({
      token: TOKEN,
    });

    await fill("  Nisha Rao ", "Long#Password1");
    await userEvent.click(
      screen.getByRole("button", { name: "Create account" }),
    );
    expect(
      await screen.findByText("Your account is ready"),
    ).toBeInTheDocument();
    expect(
      callsTo(fetchMock, "POST", "/admin/auth/invite/accept")[0].body,
    ).toEqual({
      token: TOKEN,
      full_name: "Nisha Rao",
      password: "Long#Password1",
    });
    // The token is taken out of the address bar once used.
    expect(window.location.hash).toBe("");
    expect(screen.getByRole("link", { name: "Go to sign-in" })).toHaveAttribute(
      "href",
      "/login",
    );
  });

  it("checks the form before calling the API", async () => {
    renderWithProviders(<InviteForm />);
    await screen.findByText(/invited you as/);
    await fill("", "short", "short");
    await userEvent.click(
      screen.getByRole("button", { name: "Create account" }),
    );
    expect(screen.getByText("Enter your name.")).toBeInTheDocument();
    expect(screen.getByText("Use at least 12 characters.")).toBeInTheDocument();
    expect(
      callsTo(fetchMock, "POST", "/admin/auth/invite/accept"),
    ).toHaveLength(0);
  });

  it("shows the API's reason when the invite cannot be used", async () => {
    fetchMock = mockApi({
      "POST /admin/auth/invite/lookup": () =>
        fail(
          404,
          "INVITE_INVALID",
          "This invite has expired. Ask a super admin to invite you again.",
          { status: "expired" },
        ),
    });
    renderWithProviders(<InviteForm />);
    expect(
      await screen.findByText(/This invite has expired/),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Password")).toBeNull();
  });

  it("a link without a token says so, without calling the API", async () => {
    window.history.replaceState(null, "", "/invite");
    renderWithProviders(<InviteForm />);
    expect(
      await screen.findByText(/This invite link is not complete/),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps the form with the reason when accepting fails", async () => {
    fetchMock = mockApi({
      "POST /admin/auth/invite/lookup": () => ok(lookup),
      "POST /admin/auth/invite/accept": () =>
        fail(
          409,
          "EMAIL_IN_USE",
          "An account with this email already exists. Ask a super admin for help.",
        ),
    });
    renderWithProviders(<InviteForm />);
    await screen.findByText(/invited you as/);
    await fill("Nisha", "Long#Password1");
    await userEvent.click(
      screen.getByRole("button", { name: "Create account" }),
    );
    expect(
      await screen.findByText(/An account with this email already exists/),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Your name")).toBeInTheDocument();
  });
});

describe("invite helpers", () => {
  it("reads only a well-formed token from the fragment", () => {
    expect(tokenFromHash(`#token=${TOKEN}`)).toBe(TOKEN);
    expect(tokenFromHash("#token=short")).toBeNull();
    expect(tokenFromHash("")).toBeNull();
  });
  it("needs matching passwords", () => {
    expect(
      validateAcceptForm({
        full_name: "A",
        password: "Long#Password1",
        confirm: "Long#Password2",
      }),
    ).toEqual({ confirm: "The two passwords are not the same." });
  });
});
