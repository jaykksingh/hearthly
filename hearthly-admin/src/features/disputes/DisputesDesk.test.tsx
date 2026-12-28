import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const role = vi.hoisted(() => ({ v: "super_admin" }));
vi.mock("@/lib/demo-user", async (orig) => {
  const m = await orig<typeof import("@/lib/demo-user")>();
  return {
    ...m,
    demoUser: {
      ...m.demoUser,
      get staff_role() {
        return role.v;
      },
    },
  };
});

import { DisputesDesk } from "./DisputesDesk";

beforeEach(() => {
  role.v = "super_admin";
});

describe("DisputesDesk", () => {
  it("lists open disputes with SLA timers and shows the first in detail", () => {
    render(<DisputesDesk />);
    expect(screen.getByRole("tab", { name: /Open · 6/ })).toBeInTheDocument();
    expect(
      screen.getByRole("tab", { name: /Resolved · 41/ }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/Breached by/).length).toBeGreaterThan(0);
    expect(
      screen.getByRole("heading", { name: /Painter late by 3 hours/ }),
    ).toBeInTheDocument();
  });

  it("requires a note, then resolves and moves the dispute to Resolved", async () => {
    render(<DisputesDesk />);
    await userEvent.click(
      screen.getByRole("button", { name: /Material bill disputed/ }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Close without action" }),
    );
    const dialog = screen.getByRole("dialog");
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Confirm" }),
    );
    expect(within(dialog).getByText(/note of at least 5/)).toBeInTheDocument();
    await userEvent.type(
      within(dialog).getByLabelText("Note"),
      "Customer agreed to the bill",
    );
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Confirm" }),
    );
    expect(screen.getByText(/BK-48198 resolved/)).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Open · 5/ })).toBeInTheDocument();
    expect(
      screen.getByRole("tab", { name: /Resolved · 42/ }),
    ).toBeInTheDocument();
  });

  it("validates the refund amount", async () => {
    render(<DisputesDesk />);
    await userEvent.click(
      screen.getByRole("button", { name: /Material bill disputed/ }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Reject and refund" }),
    );
    const dialog = screen.getByRole("dialog");
    const amount = within(dialog).getByLabelText("Amount (₹)");
    await userEvent.clear(amount);
    await userEvent.type(amount, "99999");
    await userEvent.type(
      within(dialog).getByLabelText("Note"),
      "Bill is above market",
    );
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Confirm" }),
    );
    expect(
      within(dialog).getByText(/Enter an amount up to/),
    ).toBeInTheDocument();
  });

  it("paginates the resolved tab", async () => {
    render(<DisputesDesk />);
    await userEvent.click(screen.getByRole("tab", { name: /Resolved/ }));
    expect(screen.getByText(/Showing 1 to 10 of 41/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText(/Showing 11 to 20 of 41/)).toBeInTheDocument();
  });

  it("is read-only for support", async () => {
    role.v = "support";
    render(<DisputesDesk />);
    await userEvent.click(
      screen.getByRole("button", { name: /Material bill disputed/ }),
    );
    expect(
      screen.getByText(/can review disputes but not resolve/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Approve bill" })).toBeNull();
  });
});
