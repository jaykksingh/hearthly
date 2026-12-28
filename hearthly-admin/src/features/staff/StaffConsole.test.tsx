import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  callsTo,
  fail,
  mockApi,
  noContent,
  ok,
  renderWithProviders,
} from "@/test/render";

const role = vi.hoisted(() => ({ v: "super_admin" }));
vi.mock("@/lib/demo-user", async (orig) => {
  const m = await orig<typeof import("@/lib/demo-user")>();
  return {
    ...m,
    demoUser: {
      ...m.demoUser,
      // The signed-in person is Anil (the first staff row), so "self" rules apply to him.
      id: "u-anil",
      get staff_role() {
        return role.v;
      },
    },
  };
});

import { StaffConsole } from "./StaffConsole";
import { initialStaff } from "./data";

/** GET /admin/staff answers with the static staff rows, in the API's shape. */
const staffItems = () =>
  initialStaff().map((s) => ({
    user_id: s.user_id,
    full_name: s.full_name,
    email: s.email,
    staff_role: s.staff_role,
    mfa_enrolled: s.mfa_enrolled,
    created_at: s.created_at,
    mfa_required_by: s.mfa_required_by,
  }));

let fetchMock: ReturnType<typeof mockApi>;

const ravi = {
  id: "inv-1",
  email: "ravi@hearthly.local",
  staff_role: "ops",
  invited_by: "u-anil",
  invited_by_name: "Anil Mehra",
  created_at: "2026-11-10T10:00:00.000Z",
  expires_at: "2026-11-17T10:00:00.000Z",
  expired: false,
};

async function renderConsole() {
  renderWithProviders(<StaffConsole />);
  await screen.findByText("Anil Mehra");
  await screen.findByText(/Invite pending: ravi@hearthly.local/);
}

let invites: (typeof ravi)[];

/** The stored two-step deadline (what GET /admin/staff/two-step-policy reads). */
let policy: {
  required_by: string | null;
  updated_at: string | null;
  updated_by: string | null;
  updated_by_name: string | null;
};

beforeEach(() => {
  role.v = "super_admin";
  const items = staffItems();
  invites = [{ ...ravi }];
  policy = {
    required_by: "2026-11-20",
    updated_at: "2026-11-10T10:00:00.000Z",
    updated_by: "u-anil",
    updated_by_name: "Anil Mehra",
  };
  fetchMock = mockApi({
    "GET /admin/staff/two-step-policy": () => ok(policy),
    "PUT /admin/staff/two-step-policy": ({ body }) => {
      const b = body as { required_by: string | null };
      policy = {
        ...policy,
        required_by: b.required_by,
        updated_at: new Date().toISOString(),
      };
      return ok(policy);
    },
    "GET /admin/staff": () => ok({ items }),
    "GET /admin/staff/invites": () => ok({ items: invites }),
    "POST /admin/staff/invites": ({ body }) => {
      const b = body as { email: string; staff_role: string };
      const created = { ...ravi, id: "inv-2", ...b };
      invites = [created, ...invites];
      return { status: 201, body: { data: created } };
    },
    "DELETE /admin/staff/invites/inv-1": () => {
      invites = invites.filter((i) => i.id !== "inv-1");
      return noContent();
    },
    "PATCH /admin/staff/u-deepak": ({ body }) => {
      const deepak = items.find((i) => i.user_id === "u-deepak")!;
      deepak.staff_role = (body as { staff_role: string }).staff_role as never;
      return ok(deepak);
    },
    "POST /admin/staff/u-farhan/mfa-reset": () => {
      const farhan = items.find((i) => i.user_id === "u-farhan");
      if (farhan) farhan.mfa_enrolled = false;
      return noContent();
    },
  });
});

afterEach(() => vi.unstubAllGlobals());

describe("StaffConsole", () => {
  it("lists staff from the API with two-step status and the required-by flag", async () => {
    await renderConsole();
    expect(screen.getByText("Priyanka Rao")).toBeInTheDocument();
    expect(screen.getAllByText(/Off, required by/).length).toBe(2);
    expect(
      screen.getByText(/Invite pending: ravi@hearthly.local/),
    ).toBeInTheDocument();
  });

  it("disables reset for self and for people without two-step", async () => {
    await renderConsole();
    expect(
      screen.getByRole("button", { name: "Reset two-step for Anil Mehra" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Reset two-step for Kiran Soni" }),
    ).toBeDisabled();
  });

  it("resets two-step after confirmation", async () => {
    await renderConsole();
    await userEvent.click(
      screen.getByRole("button", { name: "Reset two-step for Farhan Ali" }),
    );
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Reset" }),
    );
    expect(
      await screen.findByText(/Two-step sign-in reset for Farhan Ali/),
    ).toBeInTheDocument();
    expect(
      callsTo(fetchMock, "POST", "/admin/staff/u-farhan/mfa-reset"),
    ).toHaveLength(1);
    expect(
      await screen.findByRole("button", {
        name: "Reset two-step for Farhan Ali",
      }),
    ).toBeDisabled();
  });

  it("invites staff from the sheet and rejects a duplicate", async () => {
    await renderConsole();
    await userEvent.click(screen.getByRole("button", { name: "Invite staff" }));
    const sheet = screen.getByRole("dialog");
    await userEvent.type(
      within(sheet).getByLabelText("Work email"),
      "ravi@hearthly.local",
    );
    await userEvent.click(
      within(sheet).getByRole("button", { name: "Send invite" }),
    );
    expect(
      within(sheet).getByText(/already has an account or a pending invite/),
    ).toBeInTheDocument();
    await userEvent.clear(within(sheet).getByLabelText("Work email"));
    await userEvent.type(
      within(sheet).getByLabelText("Work email"),
      "new@hearthly.local",
    );
    await userEvent.selectOptions(
      within(sheet).getByLabelText("Role"),
      "finance",
    );
    await userEvent.click(
      within(sheet).getByRole("button", { name: "Send invite" }),
    );
    expect(
      await screen.findByText(/Invite sent to new@hearthly.local as Finance/),
    ).toBeInTheDocument();
    expect(
      callsTo(fetchMock, "POST", "/admin/staff/invites").map((c) => c.body),
    ).toEqual([{ email: "new@hearthly.local", staff_role: "finance" }]);
    // The list reloads from the API with the new invite.
    expect(
      await screen.findByText(/Invite pending: new@hearthly.local as Finance/),
    ).toBeInTheDocument();
  });

  it("shows the API's reason when an invite cannot be sent, and keeps the sheet open", async () => {
    fetchMock = mockApi({
      "GET /admin/staff": () => ok({ items: staffItems() }),
      "GET /admin/staff/invites": () => ok({ items: invites }),
      "POST /admin/staff/invites": () =>
        fail(
          409,
          "EMAIL_IN_USE",
          "This email already belongs to a Hearthly account that is not staff. Use another email.",
        ),
    });
    await renderConsole();
    await userEvent.click(screen.getByRole("button", { name: "Invite staff" }));
    const sheet = screen.getByRole("dialog");
    await userEvent.type(
      within(sheet).getByLabelText("Work email"),
      "customer@example.com",
    );
    await userEvent.click(
      within(sheet).getByRole("button", { name: "Send invite" }),
    );
    expect(
      await within(sheet).findByText(/belongs to a Hearthly account/),
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("an expired invite is shown as expired, and its email can be invited again", async () => {
    invites = [{ ...ravi, expired: true }];
    renderWithProviders(<StaffConsole />);
    expect(
      await screen.findByText(/Invite expired: ravi@hearthly.local/),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Invite staff" }));
    const sheet = screen.getByRole("dialog");
    await userEvent.type(
      within(sheet).getByLabelText("Work email"),
      "ravi@hearthly.local",
    );
    await userEvent.click(
      within(sheet).getByRole("button", { name: "Send invite" }),
    );
    expect(
      await screen.findByText(/Invite sent to ravi@hearthly.local/),
    ).toBeInTheDocument();
  });

  it("edits a role through the API, which signs the person out", async () => {
    await renderConsole();
    await userEvent.click(
      screen.getByRole("button", { name: "Edit role for Deepak Joshi" }),
    );
    expect(screen.getByText(/signed out on every device/)).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Role"), "support");
    await userEvent.click(screen.getByRole("button", { name: "Save role" }));
    expect(
      await screen.findByText(/Deepak Joshi is now Support/),
    ).toBeInTheDocument();
    expect(
      callsTo(fetchMock, "PATCH", "/admin/staff/u-deepak").map((c) => c.body),
    ).toEqual([{ staff_role: "support" }]);
  });

  it("keeps the role dialog open with the API's reason when the change fails", async () => {
    fetchMock = mockApi({
      "GET /admin/staff": () => ok({ items: staffItems() }),
      "GET /admin/staff/invites": () => ok({ items: [] }),
      "PATCH /admin/staff/u-deepak": () =>
        fail(404, "NOT_FOUND", "Staff member not found."),
    });
    renderWithProviders(<StaffConsole />);
    await screen.findByText("Deepak Joshi");
    await userEvent.click(
      screen.getByRole("button", { name: "Edit role for Deepak Joshi" }),
    );
    await userEvent.selectOptions(screen.getByLabelText("Role"), "finance");
    await userEvent.click(screen.getByRole("button", { name: "Save role" }));
    expect(
      await within(screen.getByRole("dialog")).findByText(
        "Staff member not found.",
      ),
    ).toBeInTheDocument();
  });

  it("cannot edit their own role", async () => {
    await renderConsole();
    expect(
      screen.getByRole("button", { name: "Edit role for Anil Mehra" }),
    ).toBeDisabled();
  });

  it("saves the two-step deadline through the API and rejects a past date", async () => {
    await renderConsole();
    const input = screen.getByLabelText("Required by");
    expect(input).toHaveValue("2026-11-20");
    expect(screen.getByText(/Set by Anil Mehra on/)).toBeInTheDocument();
    await userEvent.clear(input);
    await userEvent.type(input, "2020-01-01");
    await userEvent.click(screen.getByRole("button", { name: "Save date" }));
    expect(
      screen.getByText("Choose today or a later date."),
    ).toBeInTheDocument();
    expect(
      callsTo(fetchMock, "PUT", "/admin/staff/two-step-policy"),
    ).toHaveLength(0);
    await userEvent.clear(input);
    await userEvent.type(input, "2099-01-01");
    await userEvent.click(screen.getByRole("button", { name: "Save date" }));
    expect(
      await screen.findByText(/Two-step is now required by/),
    ).toBeInTheDocument();
    expect(
      callsTo(fetchMock, "PUT", "/admin/staff/two-step-policy").map(
        (c) => c.body,
      ),
    ).toEqual([{ required_by: "2099-01-01" }]);
  });

  it("the saved deadline is still there after a reload (it comes from the API)", async () => {
    const { unmount } = renderWithProviders(<StaffConsole />);
    await screen.findByText("Anil Mehra");
    const input = await screen.findByLabelText("Required by");
    await userEvent.clear(input);
    await userEvent.type(input, "2099-03-15");
    await userEvent.click(screen.getByRole("button", { name: "Save date" }));
    await screen.findByText(/Two-step is now required by/);
    unmount();
    // A reload: a new store, nothing kept in the page.
    renderWithProviders(<StaffConsole />);
    await screen.findByText("Anil Mehra");
    await waitFor(() =>
      expect(screen.getByLabelText("Required by")).toHaveValue("2099-03-15"),
    );
  });

  it("shows why the deadline could not be saved, and keeps the typed date", async () => {
    fetchMock = mockApi({
      "GET /admin/staff": () => ok({ items: staffItems() }),
      "GET /admin/staff/invites": () => ok({ items: [] }),
      "GET /admin/staff/two-step-policy": () => ok(policy),
      "PUT /admin/staff/two-step-policy": () =>
        fail(500, "INTERNAL_SERVER_ERROR", "Something went wrong. Try again."),
    });
    renderWithProviders(<StaffConsole />);
    await waitFor(() =>
      expect(screen.getByLabelText("Required by")).toHaveValue("2026-11-20"),
    );
    const input = screen.getByLabelText("Required by");
    await userEvent.clear(input);
    await userEvent.type(input, "2099-01-01");
    await userEvent.click(screen.getByRole("button", { name: "Save date" }));
    expect(
      await screen.findByText("Something went wrong. Try again."),
    ).toBeInTheDocument();
    expect(input).toHaveValue("2099-01-01");
  });

  it("asks before removing the two-step deadline, then removes it through the API", async () => {
    await renderConsole();
    await userEvent.click(
      screen.getByRole("button", { name: "Remove deadline" }),
    );
    expect(
      screen.getByText(/still have to set it up at their next sign-in/),
    ).toBeInTheDocument();
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Remove deadline",
      }),
    );
    expect(
      await screen.findByText(/two-step deadline was removed/),
    ).toBeInTheDocument();
    expect(
      callsTo(fetchMock, "PUT", "/admin/staff/two-step-policy").map(
        (c) => c.body,
      ),
    ).toEqual([{ required_by: null }]);
  });

  it("shows the roles matrix", async () => {
    await renderConsole();
    const table = screen.getByRole("table", {
      name: /Which role can open which area/,
    });
    expect(within(table).getByText("Audit log")).toBeInTheDocument();
  });

  it("renders nothing for other roles, and does not load the staff list", () => {
    role.v = "ops";
    renderWithProviders(<StaffConsole />);
    expect(screen.queryByText("Invite staff")).toBeNull();
    expect(callsTo(fetchMock, "GET", "/admin/staff")).toHaveLength(0);
    expect(callsTo(fetchMock, "GET", "/admin/staff/invites")).toHaveLength(0);
  });
});
