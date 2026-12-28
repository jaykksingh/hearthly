import { describe, expect, it } from "vitest";
import { bookingPanels, candidateLists, queueItems } from "./data";
import {
  assignPartner,
  cancelBooking,
  sendOffers,
  syncQueueItem,
  visibleCandidates,
} from "./logic";

const [first] = queueItems;
const panel = bookingPanels[first.booking_id];
const trade = panel.positions.find((x) => x.filled < x.needed)!.trade;
const list = candidateLists[first.booking_id][trade];
const cand = list.items[0];

describe("dispatch local actions", () => {
  it("assigning fills a position and logs the action", () => {
    const next = assignPartner(panel, cand, trade, false, "");
    const before = panel.positions.find((x) => x.trade === trade)!.filled;
    expect(next.positions.find((x) => x.trade === trade)!.filled).toBe(
      before + 1,
    );
    expect(next.assignments.at(-1)?.partner_id).toBe(cand.partner_id);
    expect(next.log[0].action).toBe("assign");
    expect(
      visibleCandidates(list, next)!.items.map((c) => c.partner_id),
    ).not.toContain(cand.partner_id);
  });

  it("offering marks the candidate as offered", () => {
    const next = sendOffers(panel, [cand], trade, 5);
    expect(next.matching.live_offers).toBeGreaterThan(0);
    const shown = visibleCandidates(list, next)!.items.find(
      (c) => c.partner_id === cand.partner_id,
    );
    expect(shown?.offer_state).toBe("offered");
  });

  it("canceling closes the actions and leaves the queue", () => {
    const next = cancelBooking(panel, "customer_request");
    expect(next.booking.status).toBe("canceled");
    expect(next.actions.assign).toBe(false);
    expect(syncQueueItem(first, next)).toBeNull();
  });

  it("keeps a still-open booking in the queue with its missing positions", () => {
    const next = sendOffers(panel, [cand], trade, 5);
    const row = syncQueueItem(first, next);
    expect(row?.offers_sent).toBe(next.offers.length);
  });
});
