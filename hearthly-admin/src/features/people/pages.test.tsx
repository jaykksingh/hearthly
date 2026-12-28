import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StaffRole } from "./types";

const role = vi.hoisted(() => ({ value: "super_admin" as StaffRole }));
vi.mock("@/lib/demo-user", async (orig) => {
  const m = await orig<typeof import("@/lib/demo-user")>();
  return {
    ...m,
    demoUser: {
      ...m.demoUser,
      get staff_role() {
        return role.value;
      },
    },
  };
});

import { CustomerDetail } from "./CustomerDetail";
import { CustomersList } from "./CustomersList";
import { CUSTOMERS, WORKERS } from "./data";
import { FieldCamps } from "./FieldCamps";
import { Societies } from "./Societies";
import { WorkerDetail } from "./WorkerDetail";
import { WorkersList } from "./WorkersList";

beforeEach(() => {
  role.value = "super_admin";
});

describe("customers list", () => {
  it("masks phones and filters by search and risk", async () => {
    const user = userEvent.setup();
    render(<CustomersList />);
    expect(
      screen.getByRole("heading", { name: "Customers" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/\+91 98••• ••210/).length).toBeGreaterThan(0);
    await user.selectOptions(screen.getByLabelText("Risk"), "at_risk");
    expect(screen.getAllByText("Gone quiet").length).toBeGreaterThan(0);
    expect(screen.queryByText("No risk")).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Search"), "zzzz");
    expect(
      screen.getByText("No customers match these filters."),
    ).toBeInTheDocument();
  });
  it("pages through results", async () => {
    const user = userEvent.setup();
    render(<CustomersList />);
    expect(
      screen.getByText(`Showing 1 to 8 of ${CUSTOMERS.length}`),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(
      screen.getByText(`Showing 9 to 16 of ${CUSTOMERS.length}`),
    ).toBeInTheDocument();
  });
});

describe("customer 360", () => {
  it("shows profile sections and saves a note", async () => {
    const user = userEvent.setup();
    render(<CustomerDetail id={CUSTOMERS[0].id} />);
    expect(
      screen.getByRole("heading", { name: "Anita Sharma" }),
    ).toBeInTheDocument();
    for (const h of [
      "Booking history",
      "Payments",
      "Disputes",
      "Profile and addresses",
      "Regular help",
      "Notes",
    ])
      expect(screen.getByRole("heading", { name: h })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save note" })).toBeDisabled();
    await user.type(screen.getByLabelText("Add a note"), "Call after 5");
    await user.click(screen.getByRole("button", { name: "Save note" }));
    expect(screen.getByText("Call after 5")).toBeInTheDocument();
    expect(screen.getByText("Note saved.")).toBeInTheDocument();
  });
  it("handles an unknown id", () => {
    render(<CustomerDetail id="nope" />);
    expect(
      screen.getByText("This customer does not exist."),
    ).toBeInTheDocument();
  });
});

describe("workers list", () => {
  it("switches tabs and filters", async () => {
    const user = userEvent.setup();
    render(<WorkersList />);
    expect(screen.getByText("Ramesh Kumar")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: /Suspended/ }));
    expect(screen.getByText("Kavita Rani")).toBeInTheDocument();
    expect(screen.queryByText("Ramesh Kumar")).not.toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: /Active/ }));
    await user.type(screen.getByLabelText("Search"), "nobody");
    expect(
      screen.getByText("No workers match these filters."),
    ).toBeInTheDocument();
    await user.click(
      screen.getAllByRole("button", { name: "Clear filters" })[0],
    );
    expect(screen.getByText("Ramesh Kumar")).toBeInTheDocument();
  });
  it("suspends selected workers after a confirm with a reason", async () => {
    const user = userEvent.setup();
    render(<WorkersList />);
    await user.click(screen.getByLabelText("Select Ramesh Kumar"));
    expect(screen.getByText("1 worker selected")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Suspend" }));
    const dlg = screen.getByRole("dialog");
    const confirm = within(dlg).getByRole("button", { name: "Suspend" });
    expect(confirm).toBeDisabled();
    await user.type(within(dlg).getByLabelText(/Reason/), "No-shows");
    await user.click(confirm);
    expect(screen.getByText("1 worker suspended.")).toBeInTheDocument();
    expect(screen.queryByText("Ramesh Kumar")).not.toBeInTheDocument();
  });
  it("hides bulk selection for support", () => {
    role.value = "support";
    render(<WorkersList />);
    expect(
      screen.queryByLabelText("Select Ramesh Kumar"),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/Support can view workers/)).toBeInTheDocument();
  });
});

describe("worker 360", () => {
  const ramesh = WORKERS[0].id;
  it("shows checks and tabs", async () => {
    const user = userEvent.setup();
    render(<WorkerDetail id={ramesh} />);
    expect(
      screen.getByRole("heading", { name: "Ramesh Kumar" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Verification checklist")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Documents" }));
    expect(screen.getByText("Skill test certificate")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Availability" }));
    expect(screen.getByText("Sun")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Earnings" }));
    expect(screen.getByText("Earnings by month")).toBeInTheDocument();
  });
  it("changes tier with a reason", async () => {
    const user = userEvent.setup();
    render(<WorkerDetail id={ramesh} />);
    await user.click(screen.getByRole("button", { name: "Change tier" }));
    await user.type(screen.getByLabelText(/Reason/), "Quality dip");
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Change tier",
      }),
    );
    expect(screen.getByText("Tier changed to Helper.")).toBeInTheDocument();
    expect(screen.getByText("Helper tier")).toBeInTheDocument();
  });
  it("suspends and reinstates", async () => {
    const user = userEvent.setup();
    render(<WorkerDetail id={ramesh} />);
    await user.click(screen.getByRole("button", { name: "Suspend" }));
    await user.type(screen.getByLabelText(/Reason/), "Safety complaint");
    await user.click(screen.getByRole("button", { name: "Suspend worker" }));
    expect(screen.getByText(/Safety complaint/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Reinstate" }));
    expect(screen.getByText("Worker reinstated.")).toBeInTheDocument();
  });
  it("is read-only for support", () => {
    role.value = "support";
    render(<WorkerDetail id={ramesh} />);
    expect(screen.getByRole("button", { name: "Suspend" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Change tier" })).toBeDisabled();
  });
  it("handles an unknown id", () => {
    render(<WorkerDetail id="nope" />);
    expect(screen.getByText("This worker does not exist.")).toBeInTheDocument();
  });
});

describe("field camps", () => {
  it("lists camps and marks a full camp", () => {
    render(<FieldCamps />);
    expect(
      screen.getByRole("heading", { name: "Field camps and skill tests" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Camp full")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Sign up worker (camp full)" }),
    ).toBeDisabled();
  });
  it("schedules a camp and shows validation", async () => {
    const user = userEvent.setup();
    render(<FieldCamps />);
    await user.click(screen.getByRole("button", { name: "Schedule camp" }));
    const dlg = screen.getByRole("dialog");
    await user.click(
      within(dlg).getByRole("button", { name: "Schedule camp" }),
    );
    expect(within(dlg).getByText("Venue is required.")).toBeInTheDocument();
  });
  it("records a result and updates the tier message", async () => {
    const user = userEvent.setup();
    render(<FieldCamps />);
    await user.click(
      screen.getByRole("button", { name: "Enter result for Vikram Singh" }),
    );
    await user.type(screen.getByLabelText(/Practical score/), "82");
    await user.click(
      screen.getByRole("button", { name: "Save result and update tier" }),
    );
    expect(
      screen.getByText("Vikram Singh moved to Full tier."),
    ).toBeInTheDocument();
    expect(screen.getByText("Passed · 82")).toBeInTheDocument();
  });
  it("requires a retest date for a fail", async () => {
    const user = userEvent.setup();
    render(<FieldCamps />);
    await user.click(
      screen.getByRole("button", { name: "Enter result for Vikram Singh" }),
    );
    await user.click(screen.getByLabelText(/Fail: stay in Helper tier/));
    expect(
      screen.getByRole("button", { name: /pick a retest date/ }),
    ).toBeDisabled();
  });
  it("completes assisted sign-up in three steps", async () => {
    const user = userEvent.setup();
    render(<FieldCamps />);
    await user.click(
      screen.getAllByRole("button", { name: "Sign up worker" })[0],
    );
    const dlg = screen.getByRole("dialog");
    await user.click(within(dlg).getByRole("button", { name: "Next" }));
    expect(
      within(dlg).getByText("Enter the worker's name."),
    ).toBeInTheDocument();
    await user.type(within(dlg).getByLabelText(/Full name/), "Ravi Kumar");
    await user.type(within(dlg).getByLabelText(/Mobile number/), "9811223344");
    await user.click(within(dlg).getByRole("button", { name: "Next" }));
    await user.type(within(dlg).getByLabelText(/Aadhaar/), "4821");
    await user.type(within(dlg).getByLabelText(/UPI ID/), "ravi@okbank");
    await user.click(within(dlg).getByRole("checkbox"));
    await user.click(within(dlg).getByRole("button", { name: "Next" }));
    await user.selectOptions(within(dlg).getByLabelText("Slot"), "9:00 AM");
    await user.click(
      within(dlg).getByRole("button", { name: "Register worker" }),
    );
    expect(screen.getByText(/Ravi Kumar registered/)).toBeInTheDocument();
    expect(screen.getByText("Ravi Kumar")).toBeInTheDocument();
  });
  it("hides actions for roles without access", () => {
    role.value = "verification";
    render(<FieldCamps />);
    expect(
      screen.queryByRole("button", { name: "Schedule camp" }),
    ).not.toBeInTheDocument();
  });
});

describe("societies", () => {
  it("opens the drawer with gate rules", async () => {
    const user = userEvent.setup();
    render(<Societies />);
    await user.click(screen.getByRole("button", { name: "Open Gaur Heights" }));
    const drawer = screen.getByRole("complementary", {
      name: "Gaur Heights details",
    });
    expect(within(drawer).getByText("Gate rules")).toBeInTheDocument();
    expect(within(drawer).getByText("Edit gate rules")).toBeInTheDocument();
  });
  it("adds a society, rejects duplicates, and filters", async () => {
    const user = userEvent.setup();
    render(<Societies />);
    await user.click(screen.getByRole("button", { name: "Add society" }));
    let dlg = screen.getByRole("dialog");
    await user.type(within(dlg).getByLabelText("Society name"), "gaur heights");
    await user.click(within(dlg).getByRole("button", { name: "Add society" }));
    expect(
      within(dlg).getByText("A society with this name already exists."),
    ).toBeInTheDocument();
    await user.clear(within(dlg).getByLabelText("Society name"));
    await user.type(within(dlg).getByLabelText("Society name"), "Eco Greens");
    await user.click(within(dlg).getByRole("button", { name: "Add society" }));
    expect(screen.getByText("Society added.")).toBeInTheDocument();
    expect(screen.getByText("Eco Greens")).toBeInTheDocument();
    dlg = undefined as never;
    await user.selectOptions(
      screen.getByLabelText("RWA partnership"),
      "declined",
    );
    expect(screen.queryByText("Eco Greens")).not.toBeInTheDocument();
  });
  it("hides add and edit for support", () => {
    role.value = "support";
    render(<Societies />);
    expect(
      screen.queryByRole("button", { name: "Add society" }),
    ).not.toBeInTheDocument();
  });
});
