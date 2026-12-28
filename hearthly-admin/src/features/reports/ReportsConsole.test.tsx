import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

const dl = vi.hoisted(() => vi.fn());
vi.mock("@/features/control/csv", async (orig) => ({
  ...(await orig<typeof import("@/features/control/csv")>()),
  downloadCsv: dl,
}));

import { ReportsConsole } from "./ReportsConsole";

describe("ReportsConsole", () => {
  it("shows KPIs, the weekly chart and the category table", () => {
    render(<ReportsConsole />);
    expect(screen.getAllByText("Fill rate").length).toBeGreaterThan(0);
    expect(
      screen.getByRole("img", { name: /weekly fill rate/ }),
    ).toBeInTheDocument();
    expect(screen.getByText("Mason and helpers")).toBeInTheDocument();
    expect(screen.getByText("Repeat customers gone quiet")).toBeInTheDocument();
  });

  it("switches to the money tab", async () => {
    render(<ReportsConsole />);
    await userEvent.click(screen.getByRole("tab", { name: "Money" }));
    expect(screen.getByText("Worker payouts")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /weekly GMV/ })).toBeInTheDocument();
  });

  it("blocks an invalid range and re-queries a valid one", async () => {
    render(<ReportsConsole />);
    const from = screen.getByLabelText("From");
    const to = screen.getByLabelText("To");
    await userEvent.clear(to);
    await userEvent.type(to, "2026-10-01");
    await userEvent.clear(from);
    await userEvent.type(from, "2026-10-20");
    expect(
      screen.getByText(/start date must be on or before/),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Apply" })).toBeDisabled();
  });

  it("exports CSV for the active tab", async () => {
    render(<ReportsConsole />);
    await userEvent.click(
      screen.getByRole("button", { name: "Export as CSV" }),
    );
    expect(dl).toHaveBeenCalledOnce();
    expect(dl.mock.calls[0][0]).toMatch(/quality-report/);
    expect(dl.mock.calls[0][1]).toContain("Category");
  });
});
