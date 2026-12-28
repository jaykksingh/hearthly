import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/disputes" }));

import { navCounts } from "@/components/AdminShell";
import { Sidebar } from "@/components/Sidebar";
import { openDisputes } from "@/features/disputes/data";
import { verificationQueue } from "@/features/verification/data";
import { navItems } from "@/lib/nav";

describe("Sidebar counts", () => {
  it("derives the Verification and Disputes badges from the static data", () => {
    expect(navCounts()).toEqual({
      "/verification": verificationQueue.length,
      "/disputes": openDisputes().length,
    });
    expect(navCounts()["/disputes"]).toBeGreaterThan(0);
  });

  it("renders 17 items in order with the count badges", () => {
    render(<Sidebar counts={navCounts()} />);
    const links = screen.getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual(
      navItems.map((i) => i.href),
    );
    expect(screen.getByRole("link", { name: /Disputes/ })).toHaveTextContent(
      String(openDisputes().length),
    );
    expect(
      screen.getByRole("link", { name: /Verification/ }),
    ).toHaveTextContent(String(verificationQueue.length));
    expect(screen.getByRole("link", { name: /Disputes/ })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});
