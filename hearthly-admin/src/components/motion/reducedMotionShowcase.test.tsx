import { act, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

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

import { AuthShowcase } from "@/app/(auth)/AuthShowcase";
import { renderWithProviders } from "@/test/render";

afterEach(() => {
  vi.useRealTimers();
});

describe("reduce motion: sign-in showcase", () => {
  it("stays on one feature and nothing travels along the route", async () => {
    vi.useFakeTimers();
    renderWithProviders(<AuthShowcase />);
    await act(async () => {
      vi.advanceTimersByTime(20_000);
    });
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
      "Verification",
    );
    expect(screen.queryByTestId("route-dot")).toBeNull();
  });
});
