"use client";

import { DataTable, type Column } from "@/components/ui/DataTable";
import { Pill } from "@/components/ui/Pill";
import { Button } from "@/components/ui/Button";
import { fieldClass } from "@/components/ui/FilterBar";
import { Users } from "lucide-react";
import type { Candidate, CandidateList, IneligibleCandidate } from "./types";
import { formatPhone } from "@/lib/format";
import {
  FORCEABLE,
  candidateReasons,
  flagLabel,
  ineligibleLabel,
  tierLabel,
  tradeName,
} from "./labels";

export interface Gate {
  enabled: boolean;
  /** Why the button is disabled; shown as its tooltip. */
  why?: string;
}

const offerPill = {
  none: null,
  offered: { label: "Offered", tone: "warning" },
  declined: { label: "Declined", tone: "danger" },
  expired: { label: "Expired", tone: "neutral" },
} as const;

/** Ranked candidates with the inputs behind each score (ADM-DSP-03) and per-row Assign and Offer. */
export function CandidatesSection({
  data,
  trades,
  trade,
  onTrade,
  showIneligible,
  onShowIneligible,
  assign,
  offer,
  onAssign,
  onOffer,
  onOverride,
}: {
  data: CandidateList | undefined;
  trades: string[];
  trade: string;
  onTrade: (t: string) => void;
  showIneligible: boolean;
  onShowIneligible: (v: boolean) => void;
  assign: Gate;
  offer: Gate;
  onAssign: (c: Candidate) => void;
  onOffer: (c: Candidate) => void;
  onOverride: (c: IneligibleCandidate) => void;
}) {
  const columns: Column<Candidate>[] = [
    { key: "rank", header: "#", numeric: true, cell: (c) => c.rank },
    {
      key: "name",
      header: "Partner",
      cell: (c) => (
        <div className="flex flex-col">
          <span className="font-semibold">{c.name}</span>
          <span className="text-small text-text-muted">
            {tradeName(c.trade)} · {formatPhone(c.phone)}
          </span>
        </div>
      ),
    },
    {
      key: "tier",
      header: "Tier",
      cell: (c) => (
        <Pill tone={c.tier === "skilled" ? "success" : "neutral"}>
          {tierLabel[c.tier]}
        </Pill>
      ),
    },
    {
      key: "why",
      header: "Why this rank",
      cell: (c) => (
        <div className="flex flex-col gap-1">
          <span className="text-small">{candidateReasons(c).join(" · ")}</span>
          {c.flags.length > 0 && (
            <span className="flex flex-wrap gap-1">
              {c.flags.map((f) => (
                <Pill key={f} tone="warning">
                  {flagLabel[f]}
                </Pill>
              ))}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "score",
      header: "Score",
      numeric: true,
      cell: (c) => `${Math.round(c.score * 100)}%`,
    },
    {
      key: "offer",
      header: "Offer",
      cell: (c) => {
        const p = offerPill[c.offer_state];
        return p ? <Pill tone={p.tone}>{p.label}</Pill> : "No offer";
      },
    },
    {
      key: "actions",
      header: "Actions",
      cell: (c) => (
        <div className="flex gap-2">
          <Button
            disabled={!assign.enabled}
            title={assign.why}
            onClick={() => onAssign(c)}
            aria-label={`Assign ${c.name}`}
          >
            Assign
          </Button>
          <Button
            variant="secondary"
            disabled={!offer.enabled || c.offer_state === "offered"}
            title={
              c.offer_state === "offered"
                ? "Already has a live offer"
                : offer.why
            }
            onClick={() => onOffer(c)}
            aria-label={`Offer to ${c.name}`}
          >
            Offer
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      <DataTable
        title={`Candidates${data ? ` · ${data.radius_km} km` : ""}`}
        actions={
          <div className="flex flex-wrap items-center gap-3 text-small">
            {trades.length > 1 && (
              <select
                aria-label="Trade"
                className={fieldClass}
                value={trade}
                onChange={(e) => onTrade(e.target.value)}
              >
                {trades.map((t) => (
                  <option key={t} value={t}>
                    {tradeName(t)}
                  </option>
                ))}
              </select>
            )}
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={showIneligible}
                onChange={(e) => onShowIneligible(e.target.checked)}
              />
              Show ineligible
            </label>
          </div>
        }
        columns={columns}
        rows={data?.items ?? []}
        getRowId={(c) => c.partner_id}
        emptyMessage="No candidates within the radius. Widen the radius or call the customer."
        emptyIcon={Users}
      />
      {showIneligible && data?.ineligible && (
        <div className="rounded-panel border border-line bg-surface">
          <h3 className="border-b border-line px-4 py-3 text-body-s font-bold">
            Not eligible ({data.ineligible.length})
          </h3>
          {data.ineligible.length === 0 ? (
            <p className="px-4 py-3 text-body-s text-text-muted">
              Everyone with this trade is already a candidate.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {data.ineligible.map((i) => {
                const canForce =
                  i.reasons.length > 0 &&
                  i.reasons.every((r) => FORCEABLE.includes(r));
                return (
                  <li
                    key={i.partner_id}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
                  >
                    <span className="text-body-s">
                      <span className="font-semibold">{i.name}</span>
                      <span className="text-text-muted">
                        {" "}
                        {i.reasons.map((r) => ineligibleLabel[r]).join(", ")}
                      </span>
                    </span>
                    <Button
                      variant="secondary"
                      disabled={!assign.enabled || !canForce}
                      title={
                        !assign.enabled
                          ? assign.why
                          : canForce
                            ? undefined
                            : "This cannot be overridden"
                      }
                      onClick={() => onOverride(i)}
                      aria-label={`Assign ${i.name} anyway`}
                    >
                      Assign anyway
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
