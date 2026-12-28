import { describe, expect, it } from "vitest";
import { allowedActions, defaultAmount, slaOf } from "./logic";
import { openDisputes } from "./data";

const now = Date.parse("2026-11-12T10:00:00Z");

describe("slaOf", () => {
  it("counts down and warns under 4 hours", () => {
    expect(slaOf(now + (3 * 60 + 20) * 60_000, now)).toEqual({
      breached: false,
      label: "3h 20m left",
      tone: "warning",
    });
    expect(slaOf(now + 9 * 3_600_000, now).tone).toBe("neutral");
    expect(slaOf(now + 45 * 60_000, now).label).toBe("45m left");
  });
  it("marks a missed SLA as breached", () => {
    expect(slaOf(now - 2 * 3_600_000, now)).toEqual({
      breached: true,
      label: "Breached by 2h 0m",
      tone: "danger",
    });
  });
});

describe("allowedActions", () => {
  const bill = { kind: "material_bill", status: "open" } as const;
  const other = { kind: "no_show", status: "open" } as const;
  it("gives finance and admin the refund", () => {
    expect(allowedActions(other, "finance")).toEqual([
      "refund",
      "rework",
      "warn_worker",
      "close",
    ]);
    expect(allowedActions(bill, "super_admin")).toContain("refund");
  });
  it("keeps refunds from ops and read-only for support", () => {
    expect(allowedActions(other, "ops")).not.toContain("refund");
    expect(allowedActions(other, "support")).toEqual([]);
  });
  it("offers nothing on a resolved dispute", () => {
    expect(
      allowedActions({ kind: "tip", status: "resolved" }, "super_admin"),
    ).toEqual([]);
  });
});

describe("defaultAmount", () => {
  it("defaults a partial approval to the shop rate", () => {
    const d = openDisputes()[0];
    expect(defaultAmount("approve_partial", d)).toBe(118000);
    expect(defaultAmount("refund", d)).toBe(145000);
  });
});
