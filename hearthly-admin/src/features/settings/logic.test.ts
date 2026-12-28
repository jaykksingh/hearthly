import { describe, expect, it } from "vitest";
import { settingsDefaults } from "./data";
import { countChanges, fromForm, toForm, validate } from "./logic";

describe("settings logic", () => {
  const saved = toForm(settingsDefaults);
  it("counts changed fields only", () => {
    expect(countChanges(saved, saved)).toBe(0);
    expect(
      countChanges(saved, {
        ...saved,
        radius_km: "7",
        offer_timeout_seconds: "45",
      }),
    ).toBe(2);
    expect(countChanges(saved, { ...saved, radius_km: " 5 " })).toBe(0);
  });
  it("validates ranges and the fee", () => {
    expect(validate(saved)).toEqual({});
    const e = validate({
      ...saved,
      radius_km: "0",
      cancellation_fee_paise: "abc",
      commission_cook_pct: "120",
      area_name: " ",
    });
    expect(Object.keys(e).sort()).toEqual([
      "area_name",
      "cancellation_fee_paise",
      "commission_cook_pct",
      "radius_km",
    ]);
  });
  it("round-trips the fee through paise", () => {
    expect(saved.cancellation_fee_paise).toBe("50");
    expect(
      fromForm({ ...saved, cancellation_fee_paise: "49.50" })
        .cancellation_fee_paise,
    ).toBe(4950);
    expect(fromForm(saved)).toEqual(settingsDefaults);
  });
});
