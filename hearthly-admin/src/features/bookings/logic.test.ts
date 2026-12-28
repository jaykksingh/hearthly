import { describe, expect, it } from "vitest";
import type { AdminBookingRow } from "./types";
import { BOOKINGS } from "./data";
import {
  amountLabel,
  bookingsCsv,
  canWriteBookings,
  isCancellable,
  isReassignable,
  queryBookings,
  slotLabel,
  statusPill,
} from "./logic";

const row = (o: Partial<AdminBookingRow> = {}): AdminBookingRow => ({
  id: "bk-1",
  ref: "BK-1",
  status: "assigned",
  flag: null,
  category: { slug: "cook", name: "Cook" },
  customer: { id: "c", name: 'Meera "MJ" Joshi', phone: "+919800000000" },
  location: { society_name: "Gaur City 2", tower: "C", flat_no: "803" },
  slot_start: "2026-11-12T01:30:00Z",
  total_paise: 18000,
  is_quote: false,
  worker: null,
  created_at: "2026-11-11T20:00:00Z",
  ...o,
});

describe("bookings logic", () => {
  it("role gates", () => {
    expect(canWriteBookings("ops")).toBe(true);
    expect(canWriteBookings("support")).toBe(false);
  });
  it("flags take precedence over status", () => {
    expect(statusPill("assigned", "worker_late").label).toBe("Worker late");
    expect(statusPill("completed", null).label).toBe("Done");
  });
  it("formats amounts", () => {
    expect(amountLabel(row())).toBe("₹180");
    expect(amountLabel(row({ total_paise: 9900, is_quote: true }))).toBe(
      "Quote ₹99 visit",
    );
    expect(amountLabel(row({ total_paise: 335000 }))).toBe("₹3,350");
  });
  it("labels slots relative to now", () => {
    const now = new Date("2026-11-12T03:00:00Z").getTime();
    expect(slotLabel("2026-11-12T05:30:00Z", now)).toBe("Today, 11:00 AM");
    expect(slotLabel("2026-11-13T04:30:00Z", now)).toBe("Tomorrow, 10:00 AM");
  });
  it("cancel and reassign rules", () => {
    expect(isCancellable("assigned")).toBe(true);
    expect(isCancellable("completed")).toBe(false);
    expect(isReassignable("in_progress")).toBe(false);
  });
  it("escapes csv", () => {
    const csv = bookingsCsv([row()]);
    expect(csv.split("\n")[1]).toContain('"Meera ""MJ"" Joshi"');
    expect(csv).toContain("Unassigned");
  });
  it("static data matches the board tab counts", () => {
    const r = queryBookings(BOOKINGS, {});
    expect(r.counts).toEqual({
      all: 268,
      finding: 4,
      assigned: 61,
      in_progress: 38,
      done: 153,
      canceled: 12,
    });
  });
  it("filters and paginates", () => {
    const r = queryBookings(BOOKINGS, { tab: "finding" });
    expect(r.total).toBe(4);
    expect(
      queryBookings(BOOKINGS, { q: "BK-48217" }).items[0].customer.name,
    ).toBe("Anita Sharma");
    expect(
      queryBookings(BOOKINGS, { category: "cook", page_size: 5 }).items,
    ).toHaveLength(5);
    expect(queryBookings(BOOKINGS, { q: "zzzz" }).total).toBe(0);
    expect(
      queryBookings(BOOKINGS, { society: "soc-ace" }).items.every(
        (x) => x.location.society_name === "Ace Divino",
      ),
    ).toBe(true);
  });
});
