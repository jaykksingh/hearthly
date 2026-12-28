import { describe, expect, it } from "vitest";
import { paiseToRupees, rupeesToPaise } from "./money";

describe("rupeesToPaise", () => {
  it.each([
    ["249", 24900],
    ["249.5", 24950],
    ["249.50", 24950],
    ["0.07", 7],
    ["19.99", 1999],
    ["1.15", 115],
    ["8.2", 820],
    ["1,249", 124900],
    [" ₹ 300 ", 30000],
    ["0", 0],
  ])("%s -> %i", (i, p) => expect(rupeesToPaise(i)).toBe(p));

  it.each(["", "abc", "-5", "1.234", "1.", ".5", "1e3", "1..2"])(
    "rejects %j",
    (i) => expect(rupeesToPaise(i)).toBeNull(),
  );
});

describe("paiseToRupees", () => {
  it.each([
    [24900, "249"],
    [24950, "249.50"],
    [7, "0.07"],
    [1999, "19.99"],
    [0, "0"],
  ])("%i -> %s", (p, r) => expect(paiseToRupees(p)).toBe(r));

  it("round-trips exactly", () => {
    for (let p = 0; p < 20000; p += 7)
      expect(rupeesToPaise(paiseToRupees(p))).toBe(p);
  });
});
