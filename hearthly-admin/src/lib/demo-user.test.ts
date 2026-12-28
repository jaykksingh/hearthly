import { describe, expect, it } from "vitest";
import { accessFor, can, canDoMoney, canOperate } from "./access";
import { DEMO_DAY_START, DEMO_NOW, DEMO_NOW_ISO, demoUser } from "./demo-user";

describe("demo user", () => {
  it("is a static super admin", () => {
    expect(demoUser).toEqual({
      id: expect.any(String),
      full_name: expect.any(String),
      email: expect.stringContaining("@"),
      staff_role: "super_admin",
    });
  });

  it("can use every area", () => {
    expect(accessFor(demoUser.staff_role)).toHaveLength(17);
  });

  it("has one fixed demo clock: 11:20 AM IST on Thu 12 Nov 2026", () => {
    expect(DEMO_NOW_ISO).toBe("2026-11-12T05:50:00.000Z");
    expect(DEMO_NOW - DEMO_DAY_START).toBe((11 * 60 + 20) * 60_000);
  });
});

describe("capabilities (access.ts)", () => {
  it("gives the demo super admin every capability", () => {
    for (const c of [
      "operate",
      "money",
      "writeWorkers",
      "writePlaces",
      "addNotes",
      "broadcast",
      "admin",
    ] as const) {
      expect(can(demoUser.staff_role, c)).toBe(true);
    }
  });

  it("keeps support read-only and finance off ops actions", () => {
    expect(canOperate("support")).toBe(false);
    expect(can("support", "addNotes")).toBe(true);
    expect(canOperate("finance")).toBe(false);
    expect(canDoMoney("finance")).toBe(true);
    expect(canDoMoney("ops")).toBe(false);
    expect(can("verification", "writeWorkers")).toBe(true);
    expect(can("ops", "admin")).toBe(false);
  });
});
