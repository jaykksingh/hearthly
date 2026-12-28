import { describe, expect, it } from "vitest";
import type { OpsKpis, SosAlert } from "./types";
import {
  acknowledgeSos,
  activeSos,
  resolveSos,
  assignText,
  canActOnOps,
  kpiTones,
  totals,
} from "./logic";

const kpis: OpsKpis = {
  fill_rate_pct: 94,
  fill_target_pct: 90,
  median_assign_min: 18,
  assign_target_min: 30,
  no_shows: 3,
  no_shows_covered: 2,
  no_shows_searching: 1,
  workers_online: 142,
  workers_verified: 310,
  bookings_today: 268,
  bookings_filled: 253,
};
const sos = (id: string, status: SosAlert["status"], at: string): SosAlert => ({
  id,
  status,
  raised_at: at,
  partner: { id: "p", name: "N", trade: "t", phone: "+919800000000" },
  booking_id: null,
  booking_ref: null,
  location: "",
  message: "",
  acknowledged_by: null,
  acknowledged_at: null,
  resolved_note: null,
});

describe("ops dashboard logic", () => {
  it("tones follow targets", () => {
    expect(kpiTones(kpis)).toEqual({
      fill: "good",
      assign: "good",
      noShows: "watch",
    });
    expect(kpiTones({ ...kpis, fill_rate_pct: 70 }).fill).toBe("bad");
    expect(kpiTones({ ...kpis, median_assign_min: 40 }).assign).toBe("watch");
  });
  it("formats assign times", () => {
    expect(assignText(12)).toBe("12 min");
    expect(assignText(180)).toBe("3 hr");
    expect(assignText(null)).toBe("None yet");
  });
  it("orders active SOS and drops resolved", () => {
    const list = activeSos([
      sos("a", "acknowledged", "2026-11-12T01:00:00Z"),
      sos("b", "resolved", "2026-11-12T00:00:00Z"),
      sos("c", "open", "2026-11-12T02:00:00Z"),
    ]);
    expect(list.map((s) => s.id)).toEqual(["c", "a"]);
  });
  it("totals and role", () => {
    expect(
      totals([
        {
          slug: "a",
          name: "A",
          booked: 2,
          filled: 1,
          median_assign_min: 1,
          no_shows: 1,
        },
        {
          slug: "b",
          name: "B",
          booked: 3,
          filled: 3,
          median_assign_min: 1,
          no_shows: 0,
        },
      ]),
    ).toEqual({ booked: 5, filled: 4, no_shows: 1 });
    expect(canActOnOps("finance")).toBe(false);
  });
  it("acknowledges then resolves with a note", () => {
    const l = [sos("a", "open", "2026-11-12T01:00:00Z")];
    const ack = acknowledgeSos(l, "a", "Priya", "2026-11-12T01:05:00Z");
    expect(ack[0].status).toBe("acknowledged");
    expect(ack[0].acknowledged_by).toBe("Priya");
    expect(resolveSos(ack, "a", "  ")[0].status).toBe("acknowledged");
    expect(resolveSos(ack, "a", "Spoke to guard")[0]).toMatchObject({
      status: "resolved",
      resolved_note: "Spoke to guard",
    });
  });
});
