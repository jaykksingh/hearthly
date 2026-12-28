import { describe, expect, it } from "vitest";
import { CUSTOMERS, SOCIETIES, WORKERS } from "./data";
import {
  campSlots,
  campStatusOf,
  canWritePlaces,
  canWriteWorkers,
  customerSummary,
  daysUntil,
  filterCustomers,
  filterSocieties,
  filterWorkers,
  inDaysText,
  pageCount,
  paginate,
  rangeText,
  relativeDay,
  tabOf,
  time12,
  toCsv,
  validateCamp,
  validateScore,
  validateSignupStep,
  validateSociety,
  workerCounts,
  type WorkerRow,
} from "./logic";

const none = { q: "", trade: "", tier: "", radius: "" as const, language: "" };

describe("roles", () => {
  it("lets support only read workers", () => {
    expect(canWriteWorkers("support")).toBe(false);
    expect(canWriteWorkers("verification")).toBe(true);
    expect(canWriteWorkers("ops")).toBe(true);
  });
  it("limits camps and societies to ops and admin", () => {
    expect(canWritePlaces("ops")).toBe(true);
    expect(canWritePlaces("super_admin")).toBe(true);
    expect(canWritePlaces("verification")).toBe(false);
  });
});

describe("paging", () => {
  it("computes pages and ranges", () => {
    expect(pageCount(0, 8)).toBe(1);
    expect(pageCount(25, 8)).toBe(4);
    expect(paginate([1, 2, 3, 4, 5], 2, 2)).toEqual([3, 4]);
    expect(rangeText(2, 8, 20)).toBe("Showing 9 to 16 of 20");
    expect(rangeText(1, 8, 0, "workers")).toBe("No workers");
  });
});

describe("customers", () => {
  it("filters by text, society, help and risk", () => {
    expect(
      filterCustomers(CUSTOMERS, {
        q: "anita",
        society: "",
        regular: "",
        risk: "",
      }),
    ).toHaveLength(1);
    expect(
      filterCustomers(CUSTOMERS, {
        q: "",
        society: "Gaur Heights",
        regular: "",
        risk: "",
      }).every((c) => c.society === "Gaur Heights"),
    ).toBe(true);
    expect(
      filterCustomers(CUSTOMERS, {
        q: "",
        society: "",
        regular: "no",
        risk: "",
      }).every((c) => c.regular_help === null),
    ).toBe(true);
    expect(
      filterCustomers(CUSTOMERS, {
        q: "",
        society: "",
        regular: "",
        risk: "at_risk",
      }).every((c) => c.risk === "gone_quiet"),
    ).toBe(true);
    expect(
      filterCustomers(CUSTOMERS, {
        q: "zzzz",
        society: "",
        regular: "",
        risk: "",
      }),
    ).toEqual([]);
  });
  it("summarises", () => {
    const s = customerSummary(CUSTOMERS);
    expect(s.total).toBe(CUSTOMERS.length);
    expect(s.atRisk).toBe(
      CUSTOMERS.filter((c) => c.risk === "gone_quiet").length,
    );
  });
  it("words relative days", () => {
    const now = Date.parse("2026-11-12T10:00:00Z");
    expect(relativeDay("2026-11-12T01:00:00Z", now)).toBe("Today");
    expect(relativeDay("2026-11-11T01:00:00Z", now)).toBe("Yesterday");
    expect(relativeDay("2026-11-02T01:00:00Z", now)).toBe("10 days ago");
    expect(relativeDay(null)).toBe("Never");
  });
});

describe("workers", () => {
  const rows = WORKERS as WorkerRow[];
  it("assigns tabs", () => {
    const counts = workerCounts(rows);
    expect(counts.active + counts.waiting + counts.suspended).toBe(rows.length);
    expect(counts.online).toBeLessThanOrEqual(counts.active);
    expect(tabOf({ ...rows[0], status: "suspended" })).toEqual(["suspended"]);
  });
  it("filters by trade, tier, radius and language", () => {
    expect(
      filterWorkers(rows, { ...none, trade: "cook" }).every(
        (w) => w.trade === "cook",
      ),
    ).toBe(true);
    expect(
      filterWorkers(rows, { ...none, tier: "helper" }).every(
        (w) => w.tier === "helper",
      ),
    ).toBe(true);
    expect(
      filterWorkers(rows, { ...none, radius: 3 }).every((w) => w.home_km <= 3),
    ).toBe(true);
    expect(
      filterWorkers(rows, { ...none, language: "en" }).every(
        (w) => w.language !== "hi",
      ),
    ).toBe(true);
    expect(filterWorkers(rows, { ...none, q: "no such worker" })).toEqual([]);
  });
});

describe("societies", () => {
  it("filters and validates", () => {
    expect(
      filterSocieties(SOCIETIES, "", "partnered").every(
        (s) => s.rwa_status === "partnered",
      ),
    ).toBe(true);
    const base = {
      name: "New Society",
      sector: "Sector 9",
      towers: 4,
      flats: 300,
      gate_approval: "gate_code" as const,
      rwa_status: "not_contacted" as const,
      contact_name: "",
      contact_role: "",
      contact_phone: "",
      contact_pref: "",
      gate_rules: SOCIETIES[0].gate_rules,
    };
    expect(validateSociety(base, SOCIETIES)).toBeNull();
    expect(validateSociety({ ...base, name: " " }, SOCIETIES)).toMatch(
      /required/,
    );
    expect(
      validateSociety({ ...base, name: "gaur heights" }, SOCIETIES),
    ).toMatch(/already exists/);
    expect(
      validateSociety(
        { ...base, name: "gaur heights" },
        SOCIETIES,
        SOCIETIES[1].id,
      ),
    ).toBeNull();
    expect(
      validateSociety({ ...base, contact_phone: "abc" }, SOCIETIES),
    ).toMatch(/phone/);
  });
});

describe("camps", () => {
  const f = {
    date: "2026-12-05",
    start_time: "09:00",
    end_time: "15:00",
    venue: "Hall",
    area: "",
    capacity: 30,
    trades: ["cook" as const],
  };
  it("validates a camp", () => {
    expect(validateCamp(f, 0, "2026-11-12")).toBeNull();
    expect(validateCamp({ ...f, venue: "" })).toMatch(/Venue/);
    expect(validateCamp(f, 0, "2026-12-30")).toMatch(/past/);
    expect(validateCamp({ ...f, capacity: 5 }, 8)).toMatch(/already booked/);
    expect(validateCamp({ ...f, end_time: "08:00" })).toMatch(/End time/);
    expect(validateCamp({ ...f, trades: [] })).toMatch(/trade/);
  });
  it("derives status", () => {
    expect(
      campStatusOf(
        { date: "2026-12-01", booked: 30, capacity: 30 },
        "2026-11-12",
      ),
    ).toBe("full");
    expect(
      campStatusOf(
        { date: "2026-12-01", booked: 26, capacity: 30 },
        "2026-11-12",
      ),
    ).toBe("filling_up");
    expect(
      campStatusOf(
        { date: "2026-12-01", booked: 3, capacity: 30 },
        "2026-11-12",
      ),
    ).toBe("open");
    expect(
      campStatusOf(
        { date: "2026-11-01", booked: 3, capacity: 30 },
        "2026-11-12",
      ),
    ).toBe("completed");
  });
  it("formats time and slots", () => {
    expect(time12("09:00")).toBe("9:00 AM");
    expect(time12("15:30")).toBe("3:30 PM");
    expect(time12("12:00")).toBe("12:00 PM");
    expect(campSlots("09:00", "11:00")).toEqual([
      "9:00 AM",
      "9:30 AM",
      "10:00 AM",
      "10:30 AM",
    ]);
  });
  it("counts days", () => {
    expect(daysUntil("2026-11-14", new Date("2026-11-12T04:00:00Z"))).toBe(2);
    expect(inDaysText(0)).toBe("today");
    expect(inDaysText(9)).toBe("in 9 days");
  });
});

describe("forms", () => {
  const f = {
    full_name: "A",
    phone: "9876543210",
    aadhaar_last4: "4821",
    upi_id: "a@okbank",
    consent: true,
    slot: "9:00 AM",
  };
  it("validates each sign-up step", () => {
    expect(validateSignupStep(0, f)).toEqual({});
    expect(
      validateSignupStep(0, { ...f, full_name: " ", phone: "123" }),
    ).toHaveProperty("phone");
    expect(validateSignupStep(1, { ...f, aadhaar_last4: "12" })).toHaveProperty(
      "aadhaar_last4",
    );
    expect(validateSignupStep(1, { ...f, upi_id: "nope" })).toHaveProperty(
      "upi_id",
    );
    expect(validateSignupStep(1, { ...f, consent: false })).toHaveProperty(
      "consent",
    );
    expect(validateSignupStep(2, { ...f, slot: "" })).toHaveProperty("slot");
  });
  it("validates the score", () => {
    expect(validateScore("")).toBeNull();
    expect(validateScore("82")).toBeNull();
    expect(validateScore("120")).not.toBeNull();
    expect(validateScore("x")).not.toBeNull();
  });
  it("escapes csv", () => {
    expect(toCsv([["a", 'b"c', null]])).toBe('"a","b""c",""');
  });
});
