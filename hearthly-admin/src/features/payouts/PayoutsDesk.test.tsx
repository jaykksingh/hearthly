import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { PayoutsDesk } from "./PayoutsDesk";

describe("PayoutsDesk", () => {
  it("shows tiles, batches and failed payouts", () => {
    render(<PayoutsDesk />);
    expect(screen.getByText("₹1,84,600")).toBeInTheDocument();
    expect(screen.getByText("Failed payouts · 5")).toBeInTheDocument();
    expect(screen.getByText("Payout batches today")).toBeInTheDocument();
    expect(screen.getByText("UPI ID inactive")).toBeInTheDocument();
  });

  it("retries one payout and updates the failed count", async () => {
    const user = userEvent.setup();
    render(<PayoutsDesk />);
    const retry = screen.getAllByRole("button", { name: "Retry" })[0];
    await user.click(retry);
    expect(screen.getByText("Failed payouts · 4")).toBeInTheDocument();
    expect(screen.getByText(/moved to the 6:00 PM batch/)).toBeInTheDocument();
  });

  it("retry all asks for confirmation and skips name mismatches", async () => {
    const user = userEvent.setup();
    render(<PayoutsDesk />);
    await user.click(screen.getByRole("button", { name: /Retry all 4/ }));
    const dlg = screen.getByRole("dialog");
    await user.click(within(dlg).getByRole("button", { name: "Retry all 4" }));
    expect(screen.getByText("Failed payouts · 1")).toBeInTheDocument();
    expect(screen.getByText(/1 need the worker to update/)).toBeInTheDocument();
  });

  it("filters by status tab and search", async () => {
    const user = userEvent.setup();
    render(<PayoutsDesk />);
    await user.click(screen.getByRole("tab", { name: /^Failed/ }));
    expect(screen.getByText("Showing 1 to 5 of 5")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: /^All/ }));
    await user.type(screen.getByLabelText("Search"), "nobody");
    expect(screen.getByText("No payouts match.")).toBeInTheDocument();
  });
});
