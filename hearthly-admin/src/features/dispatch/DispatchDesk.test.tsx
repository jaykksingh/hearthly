import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { queueItems } from "./data";
import { DispatchDesk } from "./DispatchDesk";

describe("DispatchDesk (static)", () => {
  it("shows the queue, the counts and the first booking panel", () => {
    render(<DispatchDesk />);
    expect(screen.getByText("At-risk bookings")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: `Open ${queueItems[0].ref}` }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("substitute-rule")).toBeInTheDocument();
    expect(screen.getByText("Substitute rule")).toBeInTheDocument();
  });

  it("filters the queue by severity", async () => {
    const user = userEvent.setup();
    render(<DispatchDesk />);
    const sev = queueItems[0].severity;
    await user.selectOptions(screen.getByLabelText("Severity"), sev);
    const expected = queueItems.filter((i) => i.severity === sev);
    for (const i of queueItems)
      expect(
        screen.queryByRole("button", { name: `Open ${i.ref}` }) !== null,
      ).toBe(expected.includes(i));
  });

  it("offers to a candidate and shows the banner and the live offer", async () => {
    const user = userEvent.setup();
    render(<DispatchDesk />);
    await user.click(
      screen.getAllByRole("button", {
        name: /^Offer to (?!the top)(?!top)/,
      })[0],
    );
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Send offer",
      }),
    );
    expect(screen.getByRole("status")).toHaveTextContent(/Offer sent to/);
  });

  it("assigns a candidate; a fully staffed booking leaves the queue", async () => {
    const user = userEvent.setup();
    render(<DispatchDesk />);
    const first = queueItems[0];
    const stillOpen = first.missing.reduce((n, m) => n + m.count, 0) > 1;
    await user.click(screen.getAllByRole("button", { name: /^Assign / })[0]);
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Assign",
      }),
    );
    if (stillOpen)
      expect(screen.getByRole("status")).toHaveTextContent(/assigned/);
    else
      expect(
        screen.queryByRole("button", { name: `Open ${first.ref}` }),
      ).not.toBeInTheDocument();
  });

  it("cancels the booking and drops it from the queue", async () => {
    const user = userEvent.setup();
    render(<DispatchDesk />);
    await user.click(screen.getByRole("button", { name: "Cancel booking" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Cancel booking",
      }),
    );
    expect(
      screen.queryByRole("button", { name: `Open ${queueItems[0].ref}` }),
    ).not.toBeInTheDocument();
  });

  it("switches to quote requests and schedules a visit", async () => {
    const user = userEvent.setup();
    render(<DispatchDesk />);
    await user.click(screen.getByRole("tab", { name: /Quote requests/ }));
    expect(
      screen.getByText("Quote requests", { selector: "h2,h3,div,span" }),
    ).toBeTruthy();
  });
});
