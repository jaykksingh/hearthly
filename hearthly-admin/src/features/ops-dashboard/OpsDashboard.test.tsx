import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { OpsDashboard } from "./OpsDashboard";

describe("OpsDashboard", () => {
  it("shows KPIs, needs-action, coverage and category rows", () => {
    render(<OpsDashboard />);
    expect(screen.getByText("Fill rate today")).toBeInTheDocument();
    expect(screen.getByText("94%")).toBeInTheDocument();
    expect(screen.getByText("Target above 90%")).toBeInTheDocument();
    expect(screen.getByText(/Cook no-show/)).toBeInTheDocument();
    expect(screen.getByText("Gaur City 2")).toBeInTheDocument();
    expect(
      screen.getByRole("cell", { name: "Mason and helpers" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("12 repeat customers have gone quiet"),
    ).toBeInTheDocument();
  });

  it("acknowledges and resolves an SOS with a note", async () => {
    const user = userEvent.setup();
    render(<OpsDashboard />);
    const panel = screen.getByRole("region", { name: "SOS alerts" });
    expect(within(panel).getByText(/SOS · 2 active/)).toBeInTheDocument();
    await user.click(
      within(panel).getByRole("button", { name: "Acknowledge" }),
    );
    expect(screen.getByText(/SOS acknowledged/)).toBeInTheDocument();
    expect(
      within(panel).queryByRole("button", { name: "Acknowledge" }),
    ).not.toBeInTheDocument();

    await user.click(
      within(panel).getAllByRole("button", { name: "Resolve" })[0],
    );
    const dlg = screen.getByRole("dialog");
    const confirm = within(dlg).getByRole("button", { name: "Mark resolved" });
    expect(confirm).toBeDisabled();
    await user.type(
      within(dlg).getByLabelText("Resolution note"),
      "Spoke to the guard",
    );
    await user.click(confirm);
    expect(screen.getByText(/SOS · 1 active/)).toBeInTheDocument();
  });

  it("lists households in a dialog", async () => {
    const user = userEvent.setup();
    render(<OpsDashboard />);
    await user.click(screen.getByRole("button", { name: "See households" }));
    expect(
      within(screen.getByRole("dialog")).getAllByRole("listitem"),
    ).toHaveLength(12);
  });
});
