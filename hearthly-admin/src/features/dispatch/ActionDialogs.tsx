"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { fieldClass } from "@/components/ui/FilterBar";
import { TextField } from "@/components/ui/TextField";
import {
  FORCEABLE,
  cancelReasonLabel,
  ineligibleLabel,
  outcomeLabel,
} from "./labels";
import type { CallOutcome, CancelReason, IneligibleReason } from "./types";

/**
 * Confirmation dialog shared by every dispatch action. `run` applies the change to the
 * local state and returns the success message; the dialog then closes through `onDone`.
 */
export function ActionDialog({
  title,
  confirmLabel,
  destructive,
  run,
  onClose,
  onDone,
  disabled,
  children,
}: {
  title: string;
  confirmLabel: string;
  destructive?: boolean;
  run: () => string;
  onClose: () => void;
  onDone: (message: string) => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Dialog title={title} onClose={onClose}>
      <div className="flex flex-col gap-3 text-body-s">{children}</div>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant={destructive ? "destructive" : "primary"}
          disabled={disabled}
          onClick={() => onDone(run())}
        >
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}

export function AssignDialog({
  partnerName,
  needsOverride,
  reasons,
  run,
  onClose,
  onDone,
}: {
  partnerName: string;
  /** Opened from the ineligible list: the override is required. */
  needsOverride: boolean;
  reasons: IneligibleReason[];
  run: (force: boolean, note: string) => string;
  onClose: () => void;
  onDone: (m: string) => void;
}) {
  const [force, setForce] = useState(needsOverride);
  const [note, setNote] = useState("");
  const blocked = reasons.filter((r) => !FORCEABLE.includes(r));
  return (
    <ActionDialog
      title={`Assign ${partnerName}?`}
      confirmLabel={force ? "Assign anyway" : "Assign"}
      run={() => run(force, note.trim())}
      onClose={onClose}
      onDone={onDone}
      disabled={blocked.length > 0}
    >
      <p>
        The partner is confirmed on this booking at once, their other live
        offers are withdrawn and they get a push. This is logged in the audit
        trail.
      </p>
      {reasons.length > 0 && (
        <p className="font-semibold">
          Not eligible: {reasons.map((r) => ineligibleLabel[r]).join(", ")}.
        </p>
      )}
      {blocked.length > 0 && (
        <p className="text-rose-text">
          Approval, police verification and the helper rule cannot be
          overridden.
        </p>
      )}
      {needsOverride && blocked.length === 0 && (
        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            checked={force}
            onChange={(e) => setForce(e.target.checked)}
            className="mt-1"
          />
          <span>
            Override offline, availability, overlap and radius checks (audited)
          </span>
        </label>
      )}
      <TextField
        label="Note (optional)"
        value={note}
        maxLength={300}
        onChange={(e) => setNote(e.target.value)}
      />
    </ActionDialog>
  );
}

export function OfferDialog({
  names,
  timeoutMinutes,
  top,
  run,
  onClose,
  onDone,
}: {
  names: string[];
  timeoutMinutes: number;
  /** "Offer to top N": the server ranks and picks. */
  top?: number;
  run: () => string;
  onClose: () => void;
  onDone: (m: string) => void;
}) {
  return (
    <ActionDialog
      title={top ? `Offer to the top ${top}?` : `Offer to ${names.join(", ")}?`}
      confirmLabel={top ? `Offer to top ${top}` : "Send offer"}
      run={run}
      onClose={onClose}
      onDone={onDone}
    >
      <p>
        {top
          ? `The ${top} best-ranked partners without a live offer each get a manual offer.`
          : "The partner gets a manual offer."}{" "}
        It stays open for {timeoutMinutes} minutes. Automated rounds keep
        running, and the first partner to accept wins.
      </p>
    </ActionDialog>
  );
}

export function WidenDialog({
  currentKm,
  defaultKm,
  unfilled,
  run,
  onClose,
  onDone,
}: {
  currentKm: number;
  defaultKm: number;
  unfilled: boolean;
  run: (km: number) => string;
  onClose: () => void;
  onDone: (m: string) => void;
}) {
  const [km, setKm] = useState(String(defaultKm));
  const n = Number(km);
  const invalid = !(n > currentKm);
  return (
    <ActionDialog
      title="Widen the search radius?"
      confirmLabel="Widen radius"
      run={() => run(n)}
      onClose={onClose}
      onDone={onDone}
      disabled={invalid}
    >
      <p>
        {unfilled
          ? "The booking goes back to Finding worker and fresh rounds start."
          : "Matching continues with the larger radius."}
      </p>
      <TextField
        label="New radius (km)"
        type="number"
        min={currentKm}
        step="0.5"
        value={km}
        error={invalid ? `Must be larger than ${currentKm} km.` : null}
        onChange={(e) => setKm(e.target.value)}
      />
    </ActionDialog>
  );
}

export function RetryDialog({
  run,
  onClose,
  onDone,
}: {
  run: () => string;
  onClose: () => void;
  onDone: (m: string) => void;
}) {
  return (
    <ActionDialog
      title="Retry matching?"
      confirmLabel="Retry matching"
      run={run}
      onClose={onClose}
      onDone={onDone}
    >
      <p>Automated rounds restart at the current radius.</p>
    </ActionDialog>
  );
}

export function CancelDialog({
  run,
  onClose,
  onDone,
}: {
  run: (b: {
    reason_code: CancelReason;
    note?: string;
    waive_fee?: boolean;
    waive_note?: string;
  }) => string;
  onClose: () => void;
  onDone: (m: string) => void;
}) {
  const [reason, setReason] = useState<CancelReason>("customer_request");
  const [note, setNote] = useState("");
  const [waive, setWaive] = useState(false);
  const [waiveNote, setWaiveNote] = useState("");
  return (
    <ActionDialog
      title="Cancel this booking?"
      confirmLabel="Cancel booking"
      destructive
      run={() =>
        run({
          reason_code: reason,
          ...(note.trim() ? { note: note.trim() } : {}),
          ...(waive ? { waive_fee: true, waive_note: waiveNote.trim() } : {}),
        })
      }
      onClose={onClose}
      onDone={onDone}
      disabled={waive && !waiveNote.trim()}
    >
      <p>
        Offers are withdrawn and the customer is told. The cancellation fee, if
        any, follows the cancellation rules.
      </p>
      <label className="flex flex-col gap-1 font-semibold">
        Reason
        <select
          className={fieldClass}
          value={reason}
          onChange={(e) => setReason(e.target.value as CancelReason)}
        >
          {(Object.keys(cancelReasonLabel) as CancelReason[]).map((r) => (
            <option key={r} value={r}>
              {cancelReasonLabel[r]}
            </option>
          ))}
        </select>
      </label>
      <TextField
        label="Note (optional)"
        value={note}
        maxLength={300}
        onChange={(e) => setNote(e.target.value)}
      />
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={waive}
          onChange={(e) => setWaive(e.target.checked)}
        />
        Waive the cancellation fee
      </label>
      {waive && (
        <TextField
          label="Why is the fee waived?"
          value={waiveNote}
          onChange={(e) => setWaiveNote(e.target.value)}
        />
      )}
    </ActionDialog>
  );
}

export function CallLogDialog({
  phone,
  run,
  onClose,
  onDone,
}: {
  phone: string;
  run: (outcome: CallOutcome, note: string) => string;
  onClose: () => void;
  onDone: (m: string) => void;
}) {
  const [outcome, setOutcome] = useState<CallOutcome>("reached");
  const [note, setNote] = useState("");
  return (
    <ActionDialog
      title="Log the call"
      confirmLabel="Save call outcome"
      run={() => run(outcome, note.trim())}
      onClose={onClose}
      onDone={onDone}
    >
      <p>Your dialer opened for {phone}. Record how the call went.</p>
      <label className="flex flex-col gap-1 font-semibold">
        Outcome
        <select
          className={fieldClass}
          value={outcome}
          onChange={(e) => setOutcome(e.target.value as CallOutcome)}
        >
          {(Object.keys(outcomeLabel) as CallOutcome[]).map((o) => (
            <option key={o} value={o}>
              {outcomeLabel[o]}
            </option>
          ))}
        </select>
      </label>
      <TextField
        label="Note (optional)"
        value={note}
        maxLength={300}
        onChange={(e) => setNote(e.target.value)}
      />
    </ActionDialog>
  );
}
