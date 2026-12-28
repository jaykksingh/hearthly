import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { BookingsList } from "./BookingsList";

describe("BookingsList", () => {
  it("shows tabs with counts and the first page", () => {
    render(<BookingsList />);
    expect(screen.getByRole("tab", { name: "All · 268" })).toBeInTheDocument();
    expect(
      screen.getByRole("tab", { name: "Finding worker · 4" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Showing 1 to 10 of 268")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "BK-48217" })).toHaveAttribute(
      "href",
      "/bookings/bk-48217",
    );
  });

  it("filters by tab, search and shows the no-results state", async () => {
    const user = userEvent.setup();
    render(<BookingsList />);
    await user.click(screen.getByRole("tab", { name: "Finding worker · 4" }));
    expect(screen.getByText("Showing 1 to 4 of 4")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: /^All/ }));
    await user.type(screen.getByLabelText("Search"), "zzzzz");
    expect(
      screen.getByText("No bookings match these filters."),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByText("Showing 1 to 10 of 268")).toBeInTheDocument();
  });

  it("paginates", async () => {
    const user = userEvent.setup();
    render(<BookingsList />);
    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByText("Showing 11 to 20 of 268")).toBeInTheDocument();
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(
      11,
    );
  });
});
