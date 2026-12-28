import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/demo-user", async (orig) => {
  const m = await orig<typeof import("@/lib/demo-user")>();
  return { ...m, demoUser: { ...m.demoUser, staff_role: "support" } };
});

import { BookingDetailView } from "./BookingDetailView";

describe("BookingDetailView as support", () => {
  it("is read-only for cancel and reassign but can add notes", () => {
    render(<BookingDetailView id="bk-48224" />);
    expect(
      screen.getByRole("button", {
        name: /Reassign worker \(support is read-only/,
      }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: /Cancel booking \(read-only role\)/ }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Save note" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Issue refund" }),
    ).not.toBeInTheDocument();
  });
});
