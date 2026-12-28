import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));

import { PaymentsDesk } from "./PaymentsDesk";

describe("PaymentsDesk", () => {
  it("shows tiles, payments and the queues", () => {
    render(<PaymentsDesk />);
    expect(screen.getByText("₹2,41,850")).toBeInTheDocument();
    expect(screen.getByText("Refunds queue · 3")).toBeInTheDocument();
    expect(
      screen.getByText("AutoPay mandate failures · 3"),
    ).toBeInTheDocument();
    expect(screen.getByText("Showing 1 to 10 of 57")).toBeInTheDocument();
  });

  it("opens a payment detail and filters", async () => {
    const user = userEvent.setup();
    render(<PaymentsDesk />);
    await user.click(
      screen.getByRole("button", { name: "Open payment for BK-48213" }),
    );
    expect(screen.getByText("UPI reference")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Pending" }));
    expect(screen.queryByText("Showing 1 to 10 of 57")).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Search"), "nobody");
    expect(screen.getByText("No payments match.")).toBeInTheDocument();
  });

  it("approves a refund written by someone else after confirming", async () => {
    const user = userEvent.setup();
    render(<PaymentsDesk />);
    await user.click(screen.getAllByRole("button", { name: "Approve" })[0]);
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Approve and refund",
      }),
    );
    expect(screen.getByText("Refunds queue · 2")).toBeInTheDocument();
    expect(screen.getByText(/Refund of ₹199 approved/)).toBeInTheDocument();
  });

  it("makes the maker wait for a second approver", async () => {
    const user = userEvent.setup();
    render(<PaymentsDesk />);
    await user.click(screen.getByRole("button", { name: "Issue refund" }));
    const dlg = screen.getByRole("dialog");
    await user.type(within(dlg).getByLabelText("Booking"), "BK-48251");
    await user.type(within(dlg).getByLabelText("Amount (₹)"), "50");
    await user.type(
      within(dlg).getByRole("textbox", { name: "Reason" }),
      "Late arrival",
    );
    await user.click(
      within(dlg).getByRole("button", { name: "Send for approval" }),
    );
    expect(screen.getByText("Refunds queue · 4")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Approve (needs a second approver)" }),
    ).toBeDisabled();
  });

  it("rejects with a reason", async () => {
    const user = userEvent.setup();
    render(<PaymentsDesk />);
    await user.click(screen.getAllByRole("button", { name: "Reject" })[0]);
    const dlg = screen.getByRole("dialog");
    const go = within(dlg).getByRole("button", { name: "Reject refund" });
    expect(go).toBeDisabled();
    await user.type(within(dlg).getByRole("textbox"), "Outside guarantee");
    await user.click(go);
    expect(screen.getByText("Refund rejected.")).toBeInTheDocument();
  });
});
