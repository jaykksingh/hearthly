import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { categories, rateRows } from "./data";
import { RateCardEditor } from "./RateCardEditor";

const cat = categories[0];
const first = rateRows[cat.id].find((r) => r.current)!;
const priceLabel = `Customer price, ${first.service.name.en}`;

describe("RateCardEditor (static)", () => {
  it("shows the first category with its services and no publish bar", () => {
    render(<RateCardEditor />);
    expect(screen.getByText(`${cat.name.en} rates`)).toBeInTheDocument();
    expect(screen.getByLabelText(priceLabel)).toBeInTheDocument();
    expect(screen.queryByText(/unpublished change/)).not.toBeInTheDocument();
    expect(screen.getByText("Pricing settings")).toBeInTheDocument();
    expect(screen.getByText("Festival surge")).toBeInTheDocument();
  });

  it("saves a draft locally and shows the publish bar", async () => {
    const user = userEvent.setup();
    render(<RateCardEditor />);
    const input = screen.getByLabelText(priceLabel);
    await user.clear(input);
    await user.type(input, "9999");
    await user.tab();
    expect(screen.getByText("Draft")).toBeInTheDocument();
    expect(screen.getByText("1 unpublished change")).toBeInTheDocument();
  });

  it("blocks payout above price", async () => {
    const user = userEvent.setup();
    render(<RateCardEditor />);
    const payout = screen.getByLabelText(
      `Worker payout, ${first.service.name.en}`,
    );
    await user.clear(payout);
    await user.type(payout, "99999");
    await user.tab();
    expect(screen.getByRole("alert")).toHaveTextContent(/cannot be more/);
    expect(screen.queryByText("Draft")).not.toBeInTheDocument();
  });

  it("publishes a draft with a note and adds a history row", async () => {
    const user = userEvent.setup();
    render(<RateCardEditor />);
    const input = screen.getByLabelText(priceLabel);
    await user.clear(input);
    await user.type(input, "9999");
    await user.tab();
    await user.click(screen.getByRole("button", { name: "Publish changes" }));
    const dlg = screen.getByRole("dialog");
    await user.type(within(dlg).getByLabelText(/Note/), "Test publish");
    await user.click(
      within(dlg).getByRole("button", { name: "Publish changes" }),
    );
    expect(screen.getByRole("status")).toHaveTextContent(/Published 1 change/);
    expect(screen.getByText("Test publish")).toBeInTheDocument();
  });

  it("discards drafts", async () => {
    const user = userEvent.setup();
    render(<RateCardEditor />);
    const input = screen.getByLabelText(priceLabel);
    await user.clear(input);
    await user.type(input, "9999");
    await user.tab();
    await user.click(screen.getByRole("button", { name: "Discard" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Discard",
      }),
    );
    expect(screen.queryByText(/unpublished change/)).not.toBeInTheDocument();
  });
});
