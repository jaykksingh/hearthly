"use client";

import { useState } from "react";
import { Phone } from "lucide-react";
import { Banner } from "@/components/ui/Banner";
import { Button, buttonClass } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { Pill } from "@/components/ui/Pill";
import { formatMoney } from "@/lib/format";
import { formatDateTime, formatPhone, formatTime } from "@/lib/format";
import {
  AssignDialog,
  CallLogDialog,
  CancelDialog,
  OfferDialog,
  RetryDialog,
  WidenDialog,
} from "./ActionDialogs";
import { CandidatesSection, type Gate } from "./CandidatesSection";
import {
  assignPartner,
  cancelBooking,
  logCall,
  retryMatching,
  sendOffers,
  visibleCandidates,
  widenRadius,
} from "./logic";
import type {
  Candidate,
  CandidateList,
  DispatchPanel,
  IneligibleCandidate,
  IneligibleReason,
} from "./types";
import {
  READ_ONLY_NOTE,
  countdownText,
  secondsBetween,
  statusLabel,
  statusTone,
  tradeName,
} from "./labels";

const TOP_N = 3;
const MANUAL_OFFER_MINUTES = 5;

/** Button enable rule: the caller's role AND the server's per-status `actions` flag. */
export function gate(canWrite: boolean, flag: boolean, status: string): Gate {
  if (!canWrite) return { enabled: false, why: READ_ONLY_NOTE };
  if (!flag)
    return {
      enabled: false,
      why: `Not available while the booking is ${status}.`,
    };
  return { enabled: true };
}

type Dlg =
  | null
  | {
      kind: "assign";
      id: string;
      name: string;
      phone: string;
      reasons: IneligibleReason[];
      override: boolean;
    }
  | { kind: "offer"; id: string; name: string }
  | { kind: "offer_top" }
  | { kind: "widen" }
  | { kind: "retry" }
  | { kind: "cancel" }
  | { kind: "call" };

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-body-s font-bold">{title}</h3>
      {children}
    </section>
  );
}

/** ADM-DSP-02..04: booking panel with the substitute rule, candidates and actions (local state only). */
export function BookingPanel({
  panel: p,
  candidateLists,
  canWrite,
  onChange,
}: {
  panel: DispatchPanel;
  /** Ranked candidates by trade for this booking. */
  candidateLists: Record<string, CandidateList>;
  canWrite: boolean;
  /** Called with the updated panel after each action. */
  onChange: (next: DispatchPanel) => void;
}) {
  const [dlg, setDlg] = useState<Dlg>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [trade, setTrade] = useState("");
  const [showIneligible, setShowIneligible] = useState(false);

  const trades = p.positions
    .filter((x) => x.filled < x.needed)
    .map((x) => x.trade);
  const activeTrade =
    trade && trades.includes(trade) ? trade : (trades[0] ?? "");
  const cands = visibleCandidates(
    candidateLists[activeTrade] ?? Object.values(candidateLists)[0],
    p,
  );

  const b = p.booking;
  const st = statusLabel[b.status] ?? b.status;
  const flags = p.actions;
  const assignGate = gate(canWrite, flags.assign, st);
  const offerGate = gate(canWrite, flags.offer, st);

  const done = (m: string) => {
    setDlg(null);
    setNotice(m);
  };

  const phone = b.customer.phone;
  const sub = p.substitute_rule;
  const dispatchNow = p.server_now;

  return (
    <div className="flex flex-col gap-4">
      <Panel
        title={
          <span className="flex flex-wrap items-center gap-2">
            {b.ref}
            <Pill tone={statusTone(b.status)}>{st}</Pill>
          </span>
        }
        bodyClassName="flex flex-col gap-4 p-4"
      >
        <div>
          <p className="text-body font-semibold">{b.title.en}</p>
          <p className="text-body-s text-text-muted">
            {b.slot.start
              ? `${formatDateTime(b.slot.start)}${b.slot.end ? ` to ${formatTime(b.slot.end)}` : ""}`
              : "No slot yet"}{" "}
            · radius {b.radius_km} km · round {p.matching.current_round} of{" "}
            {p.matching.max_rounds} · {p.matching.live_offers} live offer
            {p.matching.live_offers === 1 ? "" : "s"}
          </p>
        </div>

        {!canWrite && <Banner tone="neutral">{READ_ONLY_NOTE}</Banner>}
        {notice && <Banner tone="success">{notice}</Banner>}

        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Booking actions"
        >
          <Button
            disabled={!gate(canWrite, flags.offer_top, st).enabled}
            title={gate(canWrite, flags.offer_top, st).why}
            onClick={() => setDlg({ kind: "offer_top" })}
          >
            Offer to top {TOP_N}
          </Button>
          <Button
            variant="secondary"
            disabled={!gate(canWrite, flags.widen_radius, st).enabled}
            title={gate(canWrite, flags.widen_radius, st).why}
            onClick={() => setDlg({ kind: "widen" })}
          >
            Widen radius
          </Button>
          <Button
            variant="secondary"
            disabled={!gate(canWrite, flags.retry, st).enabled}
            title={gate(canWrite, flags.retry, st).why}
            onClick={() => setDlg({ kind: "retry" })}
          >
            Retry matching
          </Button>
          <a
            href={`tel:${phone}`}
            className={buttonClass("secondary")}
            onClick={() => setDlg({ kind: "call" })}
          >
            <Phone size={16} aria-hidden /> Call customer
          </a>
          <Button
            variant="destructive"
            disabled={!gate(canWrite, flags.cancel, st).enabled}
            title={gate(canWrite, flags.cancel, st).why}
            onClick={() => setDlg({ kind: "cancel" })}
          >
            Cancel booking
          </Button>
        </div>

        <Section title="Substitute rule">
          <div
            data-testid="substitute-rule"
            className="rounded-button bg-marigold-soft px-3.5 py-3 text-body-s"
          >
            <p>{sub.text.en}</p>
            <p className="mt-1.5 font-semibold">
              {sub.applies
                ? [
                    sub.late
                      ? "Late call-off: radius widened at once"
                      : sub.phase === 2
                        ? `Phase 2: radius widened to ${sub.widen_radius_km} km`
                        : `Phase 1: normal radius for ${sub.phase1_minutes} min`,
                    sub.phase_ends_at && sub.phase === 1
                      ? `widens in ${countdownText(secondsBetween(sub.phase_ends_at, dispatchNow))}`
                      : null,
                    sub.escalate_at
                      ? `escalates at ${formatTime(sub.escalate_at)}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")
                : "Not active: no worker has called off on this booking."}
            </p>
          </div>
        </Section>

        <Section title="Customer and address">
          <p className="text-body-s">
            {b.customer.name ?? "Customer"} ·{" "}
            <span className="tabular-nums">{formatPhone(phone)}</span>
          </p>
          <p className="text-body-s text-text-muted">
            {[
              b.address.society_name,
              b.address.tower && `Tower ${b.address.tower}`,
              b.address.flat_no ?? b.address.house_no,
              b.address.area,
              b.address.city,
              b.address.pincode,
            ]
              .filter(Boolean)
              .join(", ")}
          </p>
          {b.notes && <p className="text-body-s">Notes: {b.notes}</p>}
          <p className="text-body-s text-text-muted">
            Total{" "}
            {b.price.total_paise === null
              ? "pending"
              : formatMoney(b.price.total_paise / 100)}
          </p>
        </Section>

        <Section title="Positions">
          <ul className="flex flex-col gap-1 text-body-s">
            {p.positions.map((x) => (
              <li key={x.trade} className="flex justify-between gap-2">
                <span>{x.label.en}</span>
                <span className="tabular-nums">
                  {x.filled} of {x.needed} filled · payout{" "}
                  {formatMoney(x.payout_paise / 100)}
                </span>
              </li>
            ))}
          </ul>
        </Section>

        {p.assignments.length > 0 && (
          <Section title="Assigned">
            <ul className="flex flex-col gap-1 text-body-s">
              {p.assignments.map((a) => (
                <li key={a.id} className="flex flex-wrap justify-between gap-2">
                  <span>
                    {a.name} · {tradeName(a.trade)}
                    {a.is_substitute && " (substitute)"}
                  </span>
                  <span className="text-text-muted">
                    via {a.assigned_via}
                    {a.gate_code && ` · gate code ${a.gate_code}`}
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        )}
      </Panel>

      <CandidatesSection
        data={cands}
        trades={trades}
        trade={activeTrade}
        onTrade={setTrade}
        showIneligible={showIneligible}
        onShowIneligible={setShowIneligible}
        assign={assignGate}
        offer={offerGate}
        onAssign={(c: Candidate) =>
          setDlg({
            kind: "assign",
            id: c.partner_id,
            name: c.name,
            phone: c.phone,
            reasons: [],
            override: false,
          })
        }
        onOffer={(c: Candidate) =>
          setDlg({ kind: "offer", id: c.partner_id, name: c.name })
        }
        onOverride={(i: IneligibleCandidate) =>
          setDlg({
            kind: "assign",
            id: i.partner_id,
            name: i.name,
            phone: "",
            reasons: i.reasons,
            override: true,
          })
        }
      />

      <Panel title={`Offers (${p.offers.length})`}>
        {p.offers.length === 0 ? (
          <p className="p-4 text-body-s text-text-muted">No offers sent yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {p.offers.map((o) => (
              <li
                key={o.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-body-s"
              >
                <span>
                  <span className="font-semibold">{o.name}</span>{" "}
                  <span className="text-text-muted">
                    {tradeName(o.trade)} ·{" "}
                    {o.kind === "manual" ? "ops offer" : `round ${o.round}`}
                    {o.distance_km !== null &&
                      ` · ${o.distance_km.toFixed(1)} km`}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  {o.status === "offered" && (
                    <span className="text-small text-text-muted">
                      expires in{" "}
                      {countdownText(secondsBetween(o.expires_at, dispatchNow))}
                    </span>
                  )}
                  <Pill
                    tone={
                      o.status === "accepted"
                        ? "success"
                        : o.status === "offered"
                          ? "warning"
                          : o.status === "declined"
                            ? "danger"
                            : "neutral"
                    }
                  >
                    {o.status}
                  </Pill>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Action log">
        {p.log.length === 0 ? (
          <p className="p-4 text-body-s text-text-muted">Nothing logged yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {p.log.map((l, i) => (
              <li key={i} className="px-4 py-2.5 text-body-s">
                <span className="text-text-muted">
                  {formatDateTime(l.at)} ·{" "}
                </span>
                <span className="font-semibold">{l.actor}</span>{" "}
                {l.action.replace(/_/g, " ")}
                {l.note && <span className="text-text-muted"> · {l.note}</span>}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {dlg?.kind === "assign" && (
        <AssignDialog
          partnerName={dlg.name}
          needsOverride={dlg.override}
          reasons={dlg.reasons}
          onClose={() => setDlg(null)}
          onDone={done}
          run={(force, note) => {
            onChange(
              assignPartner(
                p,
                { partner_id: dlg.id, name: dlg.name, phone: dlg.phone },
                activeTrade,
                force,
                note,
              ),
            );
            return `${dlg.name} assigned.`;
          }}
        />
      )}
      {dlg?.kind === "offer" && (
        <OfferDialog
          names={[dlg.name]}
          timeoutMinutes={MANUAL_OFFER_MINUTES}
          onClose={() => setDlg(null)}
          onDone={done}
          run={() => {
            const c = cands?.items.find((x) => x.partner_id === dlg.id);
            onChange(
              sendOffers(
                p,
                [
                  {
                    partner_id: dlg.id,
                    name: dlg.name,
                    distance_km: c?.distance_km ?? null,
                  },
                ],
                activeTrade,
                MANUAL_OFFER_MINUTES,
              ),
            );
            return `Offer sent to ${dlg.name}.`;
          }}
        />
      )}
      {dlg?.kind === "offer_top" && (
        <OfferDialog
          names={[]}
          top={TOP_N}
          timeoutMinutes={MANUAL_OFFER_MINUTES}
          onClose={() => setDlg(null)}
          onDone={done}
          run={() => {
            const picks = (cands?.items ?? [])
              .filter((c) => c.offer_state !== "offered")
              .slice(0, TOP_N);
            onChange(sendOffers(p, picks, activeTrade, MANUAL_OFFER_MINUTES));
            return `Offers sent to ${picks.length} partners.`;
          }}
        />
      )}
      {dlg?.kind === "widen" && (
        <WidenDialog
          currentKm={b.radius_km}
          defaultKm={Math.max(sub.widen_radius_km, b.radius_km + 1)}
          unfilled={b.status === "unfilled"}
          onClose={() => setDlg(null)}
          onDone={done}
          run={(km) => {
            onChange(widenRadius(p, km));
            return `Radius widened to ${km} km.`;
          }}
        />
      )}
      {dlg?.kind === "retry" && (
        <RetryDialog
          onClose={() => setDlg(null)}
          onDone={done}
          run={() => {
            onChange(retryMatching(p));
            return "Matching restarted.";
          }}
        />
      )}
      {dlg?.kind === "cancel" && (
        <CancelDialog
          onClose={() => setDlg(null)}
          onDone={done}
          run={(body) => {
            onChange(cancelBooking(p, body.reason_code, body.note));
            return "Booking canceled.";
          }}
        />
      )}
      {dlg?.kind === "call" && (
        <CallLogDialog
          phone={formatPhone(phone)}
          onClose={() => setDlg(null)}
          onDone={done}
          run={(outcome, note) => {
            onChange(logCall(p, outcome, note));
            return "Call outcome saved.";
          }}
        />
      )}
    </div>
  );
}

export type { DispatchPanel };
