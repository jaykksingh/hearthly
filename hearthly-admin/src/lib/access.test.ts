import { describe, expect, it } from "vitest";
import { accessFor, canAccess, lockedRoutes } from "./access";
import { navItems } from "./nav";

describe("access matrix (API contract)", () => {
  it("lets super_admin use every nav route", () => {
    for (const i of navItems)
      expect(canAccess("super_admin", i.href)).toBe(true);
  });
  it("verification is super_admin + verification only (not ops)", () => {
    expect(canAccess("verification", "/verification")).toBe(true);
    expect(canAccess("ops", "/verification")).toBe(false);
    expect(canAccess("finance", "/verification")).toBe(false);
    expect(canAccess("support", "/verification")).toBe(false);
  });
  it("finance gets payments, payouts, rate cards, disputes, reports", () => {
    expect(accessFor("finance").sort()).toEqual(
      [
        "dashboard",
        "disputes",
        "payments",
        "payouts",
        "rate-cards",
        "reports",
      ].sort(),
    );
  });
  it("guards nested routes by their first segment", () => {
    expect(canAccess("finance", "/workers/123")).toBe(false);
    expect(canAccess("ops", "/workers/123")).toBe(true);
  });
  it("only super_admin may use staff, settings and audit log", () => {
    for (const r of ["ops", "verification", "finance", "support"] as const) {
      expect(lockedRoutes(r)).toEqual(
        expect.arrayContaining(["/staff", "/settings", "/audit-log"]),
      );
    }
  });
  it("the access list from GET /admin/me wins over the matrix", () => {
    expect(canAccess("ops", "/verification", ["verification"])).toBe(true);
    expect(canAccess("super_admin", "/payments", ["dashboard"])).toBe(false);
    expect(lockedRoutes("ops", ["dashboard"])).toContain("/bookings");
  });
});
