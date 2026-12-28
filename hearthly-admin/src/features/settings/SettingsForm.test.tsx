import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { SettingsForm } from "./SettingsForm";

describe("SettingsForm", () => {
  it("shows the grouped settings and both languages", () => {
    render(<SettingsForm />);
    for (const h of [
      "Service area",
      "Matching",
      "Substitutes",
      "Cancellation fees",
      "Commission",
      "Rework guarantee",
      "Languages",
    ])
      expect(screen.getByRole("heading", { name: h })).toBeInTheDocument();
    expect(screen.getByText("Hindi")).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Unsaved changes" }),
    ).toBeNull();
  });

  it("counts unsaved changes, discards and saves", async () => {
    render(<SettingsForm />);
    const timeout = screen.getByLabelText("Offer timeout");
    await userEvent.clear(timeout);
    await userEvent.type(timeout, "45");
    await userEvent.clear(screen.getByLabelText("Radius"));
    await userEvent.type(screen.getByLabelText("Radius"), "7");
    expect(screen.getByText(/2 changes not saved yet/)).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Discard changes" }),
    );
    // Discarding asks first; Cancel keeps the edits.
    const dialog = screen.getByRole("dialog", {
      name: "Discard unsaved changes?",
    });
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Cancel" }),
    );
    expect(screen.getByLabelText("Offer timeout")).toHaveValue("45");
    await userEvent.click(
      screen.getByRole("button", { name: "Discard changes" }),
    );
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Discard changes",
      }),
    );
    expect(screen.getByLabelText("Offer timeout")).toHaveValue("30");
    expect(
      screen.queryByRole("region", { name: "Unsaved changes" }),
    ).toBeNull();

    await userEvent.clear(screen.getByLabelText("Offer timeout"));
    await userEvent.type(screen.getByLabelText("Offer timeout"), "45");
    expect(screen.getByText(/1 change not saved yet/)).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Save settings" }),
    );
    expect(screen.getByText(/Settings saved/)).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Unsaved changes" }),
    ).toBeNull();
  });

  it("refuses to save invalid values", async () => {
    render(<SettingsForm />);
    await userEvent.clear(screen.getByLabelText("Cook commission"));
    await userEvent.type(screen.getByLabelText("Cook commission"), "150");
    await userEvent.click(
      screen.getByRole("button", { name: "Save settings" }),
    );
    expect(screen.getByText(/Fix the highlighted fields/)).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Unsaved changes" }),
    ).toBeInTheDocument();
  });
});
