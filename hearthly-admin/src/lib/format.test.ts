import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatDateTime,
  formatMoney,
  formatPhone,
  formatTime,
  formatWaiting,
  initials,
  maskAadhaar,
  maskPhone,
} from "./format";

describe("formatMoney", () => {
  it("uses Indian grouping and no decimals for whole rupees", () => {
    expect(formatMoney(125000)).toBe("₹1,25,000");
    expect(formatMoney(10800)).toBe("₹10,800");
    expect(formatMoney(249)).toBe("₹249");
    expect(formatMoney(0)).toBe("₹0");
  });
  it("shows two decimals only when paise exist", () => {
    expect(formatMoney(249.5)).toBe("₹249.50");
    expect(formatMoney(1250.75)).toBe("₹1,250.75");
  });
});

describe("dates and times (IST)", () => {
  it("formats the date in month-name style", () => {
    expect(formatDate("2026-11-02T06:00:00Z")).toBe("Mon, Nov 2");
  });
  it("converts to IST across midnight", () => {
    // 20:00 UTC on Nov 1 is 01:30 IST on Nov 2
    expect(formatDate("2026-11-01T20:00:00Z")).toBe("Mon, Nov 2");
    expect(formatTime("2026-11-01T20:00:00Z")).toBe("1:30 AM");
  });
  it("formats time as 7:00 AM", () => {
    expect(formatTime("2026-11-02T01:30:00Z")).toBe("7:00 AM");
    expect(formatDateTime("2026-11-02T13:30:00Z")).toBe("Mon, Nov 2, 7:00 PM");
  });
});

describe("phone", () => {
  it("formats +91 5+5", () => {
    expect(formatPhone("+919876543210")).toBe("+91 98765 43210");
    expect(formatPhone("9876543210")).toBe("+91 98765 43210");
  });
  it("masks for admin", () => {
    expect(maskPhone("+919876543210")).toBe("+91 98••• ••210");
  });
  it("returns unrecognised input unchanged", () => {
    expect(formatPhone("12345")).toBe("12345");
  });
});

describe("maskAadhaar", () => {
  it("only ever shows the last four digits", () => {
    expect(maskAadhaar("XXXX XXXX 4821")).toBe("XXXX XXXX 4821");
    expect(maskAadhaar("123456784821")).toBe("XXXX XXXX 4821");
    expect(maskAadhaar("1234 5678 4821")).toBe("XXXX XXXX 4821");
    expect(maskAadhaar("4821")).toBe("XXXX XXXX 4821");
  });
  it("does not leak when there is nothing to show", () => {
    expect(maskAadhaar(null)).toBe("XXXX XXXX XXXX");
    expect(maskAadhaar("12")).toBe("XXXX XXXX XXXX");
  });
});

describe("initials and waiting", () => {
  it("builds initials", () => {
    expect(initials("Suresh Yadav")).toBe("SY");
    expect(initials("Geeta")).toBe("G");
    expect(initials("")).toBe("?");
  });
  it("formats waiting age", () => {
    const now = Date.parse("2026-11-09T12:00:00Z");
    expect(formatWaiting("2026-11-09T11:48:00Z", now)).toBe("12 min");
    expect(formatWaiting("2026-11-09T07:00:00Z", now)).toBe("5 h");
    expect(formatWaiting("2026-11-06T12:00:00Z", now)).toBe("3 d");
  });
});
