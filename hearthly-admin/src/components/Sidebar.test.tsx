import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/disputes" }));

import { navCounts } from "@/components/AdminShell";
import { Sidebar } from "@/components/Sidebar";
import { openDisputes } from "@/features/disputes/data";
import { navItems } from "@/lib/nav";

describe("Sidebar counts", () => {
  it("uses the API total for Verification (none until known) and static data for Disputes", () => {
    expect(navCounts(7)).toEqual({
      "/verification": 7,
      "/disputes": openDisputes().length,
    });
    expect(navCounts()).not.toHaveProperty("/verification");
    expect(navCounts()["/disputes"]).toBeGreaterThan(0);
  });

  it("renders 17 items in order with the count badges", () => {
    render(<Sidebar counts={navCounts(7)} />);
    const links = screen.getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual(
      navItems.map((i) => i.href),
    );
    expect(screen.getByRole("link", { name: /Disputes/ })).toHaveTextContent(
      String(openDisputes().length),
    );
    expect(
      screen.getByRole("link", { name: /Verification/ }),
    ).toHaveTextContent("7");
    expect(screen.getByRole("link", { name: /Disputes/ })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});
