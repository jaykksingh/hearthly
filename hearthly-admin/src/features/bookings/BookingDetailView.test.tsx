import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { BookingDetailView } from "./BookingDetailView";

describe("BookingDetailView", () => {
  it("renders timeline, people, money, gate code and audit", () => {
    render(<BookingDetailView id="bk-48217" />);
    expect(
      screen.getByRole("heading", { name: "BK-48217" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Material bill uploaded")).toBeInTheDocument();
    expect(screen.getByText("Anita Sharma")).toBeInTheDocument();
    expect(screen.getByText("Ramesh Kumar")).toBeInTheDocument();
    expect(screen.getByText("4821")).toBeInTheDocument();
    expect(screen.getByText("Audit trail")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Bookings/ })).toHaveAttribute(
      "href",
      "/bookings",
    );
  });

  it("does not repeat the category in the subtitle", () => {
    render(<BookingDetailView id="bk-48213" />);
    expect(screen.getByText(/^Cook · Today, 7:00 AM$/)).toBeInTheDocument();
    render(<BookingDetailView id="bk-48217" />);
    expect(
      screen.getByText(/^Electrician · Ceiling fan fitting · /),
    ).toBeInTheDocument();
  });

  it("cancels through a confirm dialog and shows the canceled state", async () => {
    const user = userEvent.setup();
    render(<BookingDetailView id="bk-48217" />);
    await user.click(screen.getByRole("button", { name: "Cancel booking" }));
    const dlg = screen.getByRole("dialog");
    await user.click(
      within(dlg).getByRole("button", { name: "Cancel booking" }),
    );
    expect(screen.getByText(/Booking canceled/)).toBeInTheDocument();
    expect(
      screen.getByText("Canceled", { selector: "span" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: /Cancel booking \(already finished\)/,
      }),
    ).toBeDisabled();
  });

  it("reassigns a worker", async () => {
    const user = userEvent.setup();
    render(<BookingDetailView id="bk-48224" />);
    await user.click(screen.getByRole("button", { name: "Reassign worker" }));
    const dlg = screen.getByRole("dialog");
    const go = within(dlg).getByRole("button", { name: "Reassign worker" });
    expect(go).toBeDisabled();
    await user.click(within(dlg).getAllByRole("radio")[0]);
    await user.type(within(dlg).getByRole("textbox"), "Worker asked to swap");
    await user.click(go);
    expect(screen.getByText(/Worker reassigned/)).toBeInTheDocument();
    expect(
      screen.getByText(/Reassigned from Sunil Sharma/),
    ).toBeInTheDocument();
  });

  it("adds a note and handles an unknown booking", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<BookingDetailView id="bk-48217" />);
    await user.type(screen.getByLabelText("Add a note"), "Called the customer");
    await user.click(screen.getByRole("button", { name: "Save note" }));
    expect(screen.getByText("Called the customer")).toBeInTheDocument();
    unmount();
    render(<BookingDetailView id="bk-1" />);
    expect(
      screen.getByText("This booking does not exist."),
    ).toBeInTheDocument();
  });
});
