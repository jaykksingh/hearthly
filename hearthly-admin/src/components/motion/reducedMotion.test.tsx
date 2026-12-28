import { screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";

// The OS "reduce motion" setting is on for this whole file (motion reads it once).
beforeAll(() => {
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: query.includes("prefers-reduced-motion"),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
      }) as unknown as MediaQueryList,
  );
});

import { OtpField } from "@/components/ui/OtpField";
import { renderWithProviders } from "@/test/render";
import { CountUp } from "./CountUp";

describe("reduce motion", () => {
  it("CountUp shows the final number at once", () => {
    renderWithProviders(<CountUp value={148} durationS={30} />);
    const visible = screen
      .getAllByText("148")
      .find((el) => el.getAttribute("aria-hidden") === "true");
    expect(visible).toBeDefined();
  });

  it("the OTP success wave has no stagger", () => {
    renderWithProviders(
      <OtpField value="123456" onChange={() => {}} success />,
    );
    for (let i = 1; i <= 6; i++) {
      expect(screen.getByLabelText(`Digit ${i}`).style.transitionDelay).toBe(
        "0s",
      );
    }
  });
});
