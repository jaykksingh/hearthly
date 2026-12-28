import { describe, expect, it } from "vitest";
import { buildReport } from "./data";
import {
  compactRupees,
  last30Days,
  niceMax,
  reportCsv,
  validateRange,
} from "./logic";

describe("range", () => {
  it("last 30 days includes today", () => {
    expect(last30Days(Date.parse("2026-11-12T08:00:00Z"))).toEqual({
      from: "2026-10-14",
      to: "2026-11-12",
    });
  });
  it("validates order and length", () => {
    expect(validateRange({ from: "2026-11-05", to: "2026-11-01" })).toMatch(
      /on or before/,
    );
    expect(validateRange({ from: "2024-01-01", to: "2026-01-01" })).toMatch(
      /366/,
    );
    expect(validateRange({ from: "", to: "2026-01-01" })).toMatch(/both/);
    expect(validateRange({ from: "2026-10-01", to: "2026-11-01" })).toBeNull();
  });
});

describe("chart helpers", () => {
  it("picks tidy axis steps", () => {
    expect(niceMax(87)).toEqual({ max: 100, step: 25 });
    expect(niceMax(0).max).toBeGreaterThan(0);
  });
  it("formats compact rupees", () => {
    expect(compactRupees(1_23_45_000_00)).toBe("₹1.2 Cr");
    expect(compactRupees(4_50_000_00)).toBe("₹4.5 L");
    expect(compactRupees(1_500_00)).toBe("₹1.5k");
  });
});

describe("buildReport and csv", () => {
  const rep = buildReport("2026-09-07", "2026-11-01");
  it("is deterministic and covers every Monday in range", () => {
    expect(rep.weekly).toHaveLength(8);
    expect(buildReport("2026-09-07", "2026-11-01")).toEqual(rep);
    expect(rep.kpis.bookings).toBe(
      rep.weekly.reduce((a, w) => a + w.bookings, 0),
    );
    expect(rep.kpis.gmv_paise).toBe(
      rep.kpis.commission_paise + rep.kpis.payouts_paise,
    );
  });
  it("exports quality and money tabs", () => {
    expect(reportCsv(rep, "quality")).toContain("Fill rate %");
    const money = reportCsv(rep, "financial");
    expect(money).toContain("GMV (INR)");
    expect(money.split("\r\n").length).toBeGreaterThan(
      rep.weekly.length + rep.categories.length,
    );
  });
});
