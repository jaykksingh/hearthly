import { describe, expect, it } from "vitest";
import { dltTemplates } from "./data";
import { dltGuard, scheduleIso, validateSchedule } from "./logic";

describe("dltGuard", () => {
  it("does not apply to WhatsApp or push", () => {
    expect(
      dltGuard("whatsapp", "workers", "hi", dltTemplates).blocked,
    ).toBeNull();
  });
  it("offers approved templates for SMS", () => {
    const g = dltGuard("sms", "customers", "en", dltTemplates);
    expect(g.blocked).toBeNull();
    expect(g.approved.map((t) => t.id)).toEqual(["dlt-1"]);
  });
  it("blocks SMS with only a pending template", () => {
    const g = dltGuard("sms", "workers", "hi", dltTemplates);
    expect(g.approved).toEqual([]);
    expect(g.blocked).toMatch(/waiting for operator approval/);
  });
  it("blocks SMS with only a rejected template", () => {
    expect(
      dltGuard("sms", "customers", "en", [
        { ...dltTemplates[0], status: "rejected" },
      ]).blocked,
    ).toMatch(/Register a template/);
  });
});

describe("schedule", () => {
  const now = Date.parse("2026-11-12T00:00:00Z");
  it("builds an IST ISO time", () => {
    expect(scheduleIso("2026-11-13", "09:00")).toBe("2026-11-13T03:30:00.000Z");
    expect(scheduleIso("", "09:00")).toBeNull();
  });
  it("requires a future time", () => {
    expect(validateSchedule("2026-11-11", "09:00", now)).toMatch(/future/);
    expect(validateSchedule("", "", now)).toMatch(/Choose/);
    expect(validateSchedule("2026-11-13", "09:00", now)).toBeNull();
  });
});
