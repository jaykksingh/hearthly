import { describe, expect, it } from "vitest";
import { initialStaff } from "./data";
import {
  matrixRows,
  missingTwoStep,
  validateEmail,
  validRequiredBy,
} from "./logic";

describe("staff logic", () => {
  it("validates invite emails", () => {
    expect(validateEmail("nope", [])).toMatch(/valid/);
    expect(validateEmail("A@x.in", ["a@x.in"])).toMatch(/already/);
    expect(validateEmail("new@x.in", [])).toBeNull();
  });
  it("derives the matrix from the access table", () => {
    const rows = matrixRows();
    expect(rows.find((r) => r.area === "staff")?.roles).toEqual([
      "super_admin",
    ]);
    expect(rows.find((r) => r.area === "disputes")?.roles).toContain("finance");
  });
  it("lists staff without two-step", () => {
    expect(missingTwoStep(initialStaff()).map((s) => s.full_name)).toEqual([
      "Kiran Soni",
      "Sunita Das",
    ]);
  });
  it("accepts today or later only", () => {
    const now = Date.parse("2026-11-12T08:00:00Z");
    expect(validRequiredBy("2026-11-12", now)).toBe(true);
    expect(validRequiredBy("2026-11-11", now)).toBe(false);
    expect(validRequiredBy("", now)).toBe(false);
  });
});
