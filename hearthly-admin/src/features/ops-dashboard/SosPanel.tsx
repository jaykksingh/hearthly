"use client";

import { useState } from "react";
import { ShieldAlert } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { fieldClass } from "@/components/ui/FilterBar";
import { Panel } from "@/components/ui/Panel";
import { Pill } from "@/components/ui/Pill";
import { ActionDialog } from "@/features/ops/ActionDialog";
import { formatTime, formatWaiting } from "@/lib/format";
import { DEMO_NOW } from "@/features/ops/demo";
import { activeSos } from "./logic";
import type { SosAlert } from "./types";

/** PAR-SAF-03: SOS alerts at the top of the ops dashboard. Acknowledge, call the partner, resolve. */
export function SosPanel({
  alerts,
  canAct,
  onAcknowledge,
  onResolve,
}: {
  alerts: SosAlert[];
  canAct: boolean;
  onAcknowledge: (id: string) => void;
  onResolve: (id: string, note: string) => void;
}) {
  const active = activeSos(alerts);
  const [resolving, setResolving] = useState<SosAlert | null>(null);
  const [calling, setCalling] = useState<SosAlert | null>(null);
  const [note, setNote] = useState("");

  if (active.length === 0) return null;

  return (
    <section
      aria-label="SOS alerts"
      className="flex flex-col gap-2 rounded-panel border-2 border-rose bg-rose-soft p-4"
    >
      <h2 className="flex items-center gap-2 text-body-l font-bold text-rose-text">
        <ShieldAlert size={22} aria-hidden />
        SOS · {active.length} active
      </h2>
      <Panel>
        <ul className="divide-y divide-line">
          {active.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-3 p-3">
              <Pill tone={a.status === "open" ? "danger" : "warning"}>
                {a.status === "open" ? "New" : "Acknowledged"}
              </Pill>
              <div className="flex min-w-60 flex-1 flex-col leading-snug">
                <span className="font-semibold">
                  {a.partner.name} · {a.partner.trade} · {a.location}
                </span>
                <span className="text-body-s">{a.message}</span>
                <span className="text-small text-text-muted">
                  Raised {formatTime(a.raised_at)} (
                  {formatWaiting(a.raised_at, DEMO_NOW)} ago)
                  {a.booking_ref && ` · ${a.booking_ref}`}
                  {a.acknowledged_by &&
                    ` · acknowledged by ${a.acknowledged_by}`}
                </span>
              </div>
              {canAct ? (
                <div className="flex flex-wrap gap-2">
                  {a.status === "open" && (
                    <Button onClick={() => onAcknowledge(a.id)}>
                      Acknowledge
                    </Button>
                  )}
                  <Button variant="secondary" onClick={() => setCalling(a)}>
                    Call partner
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setNote("");
                      setResolving(a);
                    }}
                  >
                    Resolve
                  </Button>
                </div>
              ) : (
                <span className="text-small text-text-muted">
                  Ops handles SOS alerts
                </span>
              )}
            </li>
          ))}
        </ul>
      </Panel>

      {calling && (
        <Dialog
          title={`Call ${calling.partner.name}`}
          onClose={() => setCalling(null)}
        >
          <p className="text-body-s">The call is logged against this alert.</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCalling(null)}>
              Close
            </Button>
            <a
              href={`tel:${calling.partner.phone}`}
              className={buttonClass("primary")}
              onClick={() => setCalling(null)}
            >
              Open dialer
            </a>
          </div>
        </Dialog>
      )}

      {resolving && (
        <ActionDialog
          title={`Resolve SOS from ${resolving.partner.name}?`}
          confirmLabel="Mark resolved"
          disabled={!note.trim()}
          onConfirm={() => {
            onResolve(resolving.id, note);
            setResolving(null);
          }}
          onClose={() => setResolving(null)}
        >
          <p>Say what was done. The note stays in the audit trail.</p>
          <textarea
            aria-label="Resolution note"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={`${fieldClass} h-auto py-2`}
          />
        </ActionDialog>
      )}
    </section>
  );
}
