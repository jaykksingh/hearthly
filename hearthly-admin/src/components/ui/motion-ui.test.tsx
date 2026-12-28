import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { CountUp } from "@/components/motion/CountUp";
import { makeStore } from "@/store";
import { toastShown } from "@/store/uiSlice";
import { renderWithProviders } from "@/test/render";
import { Dialog } from "./Dialog";
import { Drawer } from "./Drawer";
import { OtpField } from "./OtpField";

describe("Toaster", () => {
  it("announces toasts politely and auto-dismisses them", async () => {
    // Real timers: faking requestAnimationFrame would stall motion's frame loop.
    const store = makeStore();
    renderWithProviders(<div />, { store });
    act(() => {
      store.dispatch(
        toastShown({ tone: "success", message: "Saved", durationMs: 150 }),
      );
    });
    const region = screen.getByRole("status", { name: "Notifications" });
    expect(region).toHaveAttribute("aria-live", "polite");
    expect(await screen.findByText("Saved")).toBeInTheDocument();
    await waitFor(() => expect(store.getState().ui.toasts).toHaveLength(0));
    await waitFor(() =>
      expect(screen.queryByText("Saved")).not.toBeInTheDocument(),
    );
  });

  it("can be dismissed by hand", async () => {
    const store = makeStore();
    renderWithProviders(<div />, { store });
    act(() => {
      store.dispatch(toastShown({ message: "Hello", durationMs: 0 }));
    });
    await userEvent.click(
      await screen.findByRole("button", { name: "Dismiss notification" }),
    );
    expect(store.getState().ui.toasts).toHaveLength(0);
  });
});

describe("Toaster timing", () => {
  it("dismisses on time even while the pointer rests on it", async () => {
    const store = makeStore();
    renderWithProviders(<div />, { store });
    act(() => {
      store.dispatch(toastShown({ message: "Hovered", durationMs: 200 }));
    });
    const toast = await screen.findByText("Hovered");
    await userEvent.hover(toast);
    await waitFor(() => expect(store.getState().ui.toasts).toHaveLength(0));
  });
});

describe("Dialog", () => {
  function Harness() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button onClick={() => setOpen(true)}>Open dialog</button>
        <Dialog open={open} title="Confirm" onClose={() => setOpen(false)}>
          <button onClick={() => setOpen(false)}>Cancel</button>
        </Dialog>
      </>
    );
  }

  it("animates out when closed instead of vanishing", async () => {
    renderWithProviders(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "Open dialog" }));
    const dialog = await screen.findByRole("dialog", { name: "Confirm" });
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    // Still on screen while the exit animation runs...
    expect(dialog).toBeInTheDocument();
    // ...then removed.
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("button", { name: "Open dialog" })).toHaveFocus();
  });
});

describe("Drawer", () => {
  function Harness({ busy = false }: { busy?: boolean }) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button onClick={() => setOpen(true)}>Open</button>
        <Drawer
          open={open}
          onClose={() => setOpen(false)}
          title="Details"
          busy={busy}
        >
          <input aria-label="Note" />
        </Drawer>
      </>
    );
  }

  it("opens as a labelled modal, focuses the first field and closes on Escape", async () => {
    renderWithProviders(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    const dialog = await screen.findByRole("dialog", { name: "Details" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(screen.getByLabelText("Note")).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("button", { name: "Open" })).toHaveFocus();
  });

  it("ignores Escape while busy", async () => {
    renderWithProviders(<Harness busy />);
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    await screen.findByRole("dialog");
    await userEvent.keyboard("{Escape}");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});

describe("OtpField states", () => {
  const base = { value: "123456", onChange: () => {} };

  it("marks every box for a wrong code", () => {
    render(<OtpField {...base} invalid shakeKey={1} />);
    for (let i = 1; i <= 6; i++) {
      expect(screen.getByLabelText(`Digit ${i}`)).toHaveClass("border-rose");
    }
  });

  it("runs the green wave left to right on success", () => {
    render(<OtpField {...base} success />);
    const delays = [1, 2, 3, 4, 5, 6].map(
      (i) =>
        parseFloat(screen.getByLabelText(`Digit ${i}`).style.transitionDelay) ||
        0,
    );
    expect(screen.getByLabelText("Digit 1")).toHaveClass(
      "border-leaf",
      "bg-leaf-soft",
    );
    expect(delays).toEqual([...delays].sort((a, b) => a - b));
    expect(delays[5]).toBeGreaterThan(delays[0]);
  });

  it("accepts a pasted code", async () => {
    const onChange = vi.fn();
    render(<OtpField value="" onChange={onChange} />);
    await userEvent.click(screen.getByLabelText("Digit 1"));
    await userEvent.paste("654321");
    expect(onChange).toHaveBeenCalledWith("654321");
  });
});

describe("CountUp", () => {
  it("gives screen readers the final value immediately and lands on it", async () => {
    renderWithProviders(<CountUp value={312} durationS={0.05} />);
    expect(
      screen.getByText("312", { selector: ".sr-only" }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen
          .getAllByText("312")
          .some((el) => el.getAttribute("aria-hidden") === "true"),
      ).toBe(true),
    );
  });
});
