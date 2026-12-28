import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { AuthShowcase, FEATURES } from "./AuthShowcase";

afterEach(() => {
  vi.useRealTimers();
});

const slideTitle = () => screen.getByRole("heading", { level: 2 }).textContent;

describe("sign-in showcase (left half)", () => {
  it("shows the picture and a card for each thing the console does", () => {
    renderWithProviders(<AuthShowcase />);
    expect(screen.getByTestId("auth-illustration")).toHaveAttribute(
      "aria-hidden",
    );
    for (const f of FEATURES) {
      expect(screen.getByText(f.card.title)).toBeInTheDocument();
    }
    expect(slideTitle()).toBe("Verification");
    // The booking on its way moves along the route.
    expect(
      screen.getByTestId("route-dot").querySelector("animateMotion"),
    ).not.toBeNull();
  });

  it("cycles through the features on its own", async () => {
    vi.useFakeTimers();
    renderWithProviders(<AuthShowcase />);
    await act(async () => {
      vi.advanceTimersByTime(5000);
    });
    await act(async () => {
      vi.advanceTimersByTime(1000); // the caption's exit animation
    });
    expect(slideTitle()).toBe("Bookings and dispatch");
  });

  it("the dots choose a feature", async () => {
    renderWithProviders(<AuthShowcase />);
    const dot = screen.getByRole("button", {
      name: "Show Payments and payouts",
    });
    await userEvent.click(dot);
    expect(
      await screen.findByRole("heading", { name: "Payments and payouts" }),
    ).toBeInTheDocument();
    expect(dot).toHaveAttribute("aria-current", "true");
  });
});
