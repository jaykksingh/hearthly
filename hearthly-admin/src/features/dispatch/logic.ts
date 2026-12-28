import type {
  Candidate,
  CandidateList,
  DispatchActions,
  DispatchPanel,
  QueueItem,
} from "./types";

/** Local state changes for the static dispatch desk. Pure: each returns a new panel. */

const MIN = 60_000;
const none: DispatchActions = {
  assign: false,
  offer: false,
  offer_top: false,
  widen_radius: false,
  cancel: false,
  retry: false,
};

const withLog = (
  p: DispatchPanel,
  action: string,
  note: string | null,
): DispatchPanel => ({
  ...p,
  log: [{ at: p.server_now, actor: "You", action, note }, ...p.log],
});

const liveOffers = (p: DispatchPanel) =>
  p.offers.filter((o) => o.status === "offered").length;

const withLive = (p: DispatchPanel): DispatchPanel => ({
  ...p,
  matching: { ...p.matching, live_offers: liveOffers(p) },
});

type Person = Pick<Candidate, "partner_id" | "name" | "phone">;

export function assignPartner(
  p: DispatchPanel,
  who: Person,
  trade: string,
  force: boolean,
  note: string,
): DispatchPanel {
  const positions = p.positions.map((x) =>
    x.trade === trade ? { ...x, filled: x.filled + 1 } : x,
  );
  const full = positions.every((x) => x.filled >= x.needed);
  return withLive(
    withLog(
      {
        ...p,
        positions,
        assignments: [
          ...p.assignments,
          {
            id: `asg-${who.partner_id}`,
            partner_id: who.partner_id,
            name: who.name,
            phone: who.phone,
            trade,
            status: "confirmed",
            is_substitute: false,
            assigned_via: "manual",
            gate_code: null,
          },
        ],
        offers: p.offers.map((o) =>
          o.partner_id === who.partner_id && o.status === "offered"
            ? { ...o, status: "accepted", responded_at: p.server_now }
            : o,
        ),
        booking: full ? { ...p.booking, status: "assigned" } : p.booking,
        actions: full ? { ...none, cancel: true } : p.actions,
      },
      force ? "assign_forced" : "assign",
      [who.name, note].filter(Boolean).join(": "),
    ),
  );
}

export function sendOffers(
  p: DispatchPanel,
  to: Pick<Candidate, "partner_id" | "name" | "distance_km">[],
  trade: string,
  minutes: number,
): DispatchPanel {
  const expires = new Date(Date.parse(p.server_now) + minutes * MIN);
  return withLive(
    withLog(
      {
        ...p,
        offers: [
          ...p.offers,
          ...to.map((c) => ({
            id: `offer-${c.partner_id}`,
            partner_id: c.partner_id,
            name: c.name,
            trade,
            kind: "manual",
            round: p.matching.current_round,
            status: "offered",
            offered_at: p.server_now,
            expires_at: expires.toISOString(),
            responded_at: null,
            distance_km: c.distance_km,
          })),
        ],
      },
      "offer",
      to.map((c) => c.name).join(", "),
    ),
  );
}

export function widenRadius(p: DispatchPanel, km: number): DispatchPanel {
  return withLog(
    {
      ...p,
      booking: {
        ...p.booking,
        radius_km: km,
        status:
          p.booking.status === "unfilled" ? "finding_worker" : p.booking.status,
      },
    },
    "widen_radius",
    `${km} km`,
  );
}

export function retryMatching(p: DispatchPanel): DispatchPanel {
  return withLog(
    { ...p, booking: { ...p.booking, status: "finding_worker" } },
    "retry",
    null,
  );
}

export function cancelBooking(
  p: DispatchPanel,
  reason: string,
  note?: string,
): DispatchPanel {
  return withLive(
    withLog(
      {
        ...p,
        booking: { ...p.booking, status: "canceled" },
        actions: none,
        offers: p.offers.map((o) =>
          o.status === "offered" ? { ...o, status: "withdrawn" } : o,
        ),
      },
      "cancel",
      [reason.replace(/_/g, " "), note].filter(Boolean).join(": "),
    ),
  );
}

export function logCall(
  p: DispatchPanel,
  outcome: string,
  note: string,
): DispatchPanel {
  return withLog(
    p,
    "call_customer",
    [outcome.replace(/_/g, " "), note].filter(Boolean).join(": "),
  );
}

/** Candidates for the panel: partners already assigned are hidden, live offers are marked. */
export function visibleCandidates(
  list: CandidateList | undefined,
  p: DispatchPanel,
): CandidateList | undefined {
  if (!list) return list;
  const assigned = new Set(p.assignments.map((a) => a.partner_id));
  const offered = new Set(
    p.offers.filter((o) => o.status === "offered").map((o) => o.partner_id),
  );
  return {
    ...list,
    radius_km: p.booking.radius_km,
    items: list.items
      .filter((c) => !assigned.has(c.partner_id))
      .map((c) =>
        offered.has(c.partner_id) ? { ...c, offer_state: "offered" } : c,
      ),
    ineligible: list.ineligible?.filter((i) => !assigned.has(i.partner_id)),
  };
}

/** Keeps a queue row in step with its panel; null when the booking left the queue. */
export function syncQueueItem(
  item: QueueItem,
  p: DispatchPanel,
): QueueItem | null {
  const missing = p.positions
    .filter((x) => x.filled < x.needed)
    .map((x) => ({ trade: x.trade, count: x.needed - x.filled }));
  if (p.booking.status === "canceled" || missing.length === 0) return null;
  return {
    ...item,
    status: p.booking.status,
    missing,
    offers_sent: p.offers.length,
  };
}
