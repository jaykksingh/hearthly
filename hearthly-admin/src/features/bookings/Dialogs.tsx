"use client";

import { useState } from "react";
import { fieldClass } from "@/components/ui/FilterBar";
import { ActionDialog } from "@/features/ops/ActionDialog";
import { getReassignCandidates } from "./data";
import { applyCancel, applyReassign, cancelReasons } from "./logic";
import type { BookingDetail, CancelReason } from "./types";

/** ADM-BKG-03: cancel with a reason; waiving the cancellation fee needs a note. */
export function CancelBookingDialog({
  booking,
  onClose,
  onDone,
}: {
  booking: BookingDetail;
  onClose: () => void;
  onDone: (message: string, next: BookingDetail) => void;
}) {
  const [reason, setReason] = useState<CancelReason>("customer_request");
  const [note, setNote] = useState("");
  const [waive, setWaive] = useState(false);
  const [waiveNote, setWaiveNote] = useState("");
  return (
    <ActionDialog
      title={`Cancel ${booking.ref}?`}
      confirmLabel="Cancel booking"
      destructive
      disabled={waive && !waiveNote.trim()}
      onConfirm={() =>
        onDone(
          "Booking canceled. The customer and worker were told.",
          applyCancel(booking, {
            reason_code: reason,
            note: note.trim() || null,
            waive_fee: waive,
            waive_note: waiveNote.trim(),
          }),
        )
      }
      onClose={onClose}
    >
      <p>
        The customer and {booking.worker?.name ?? "the worker"} get a message. A
        late cancellation fee applies once a worker is assigned. This is logged
        in the audit trail.
      </p>
      <label className="flex flex-col gap-1">
        <span className="text-small font-semibold text-text-muted">Reason</span>
        <select
          className={fieldClass}
          value={reason}
          onChange={(e) => setReason(e.target.value as CancelReason)}
        >
          {cancelReasons.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-small font-semibold text-text-muted">
          Note (optional)
        </span>
        <textarea
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="rounded-field border border-line px-3 py-2"
        />
      </label>
      <label className="flex items-start gap-2">
        <input
          type="checkbox"
          checked={waive}
          onChange={(e) => setWaive(e.target.checked)}
          className="mt-1"
        />
        <span>Waive the cancellation fee</span>
      </label>
      {waive && (
        <label className="flex flex-col gap-1">
          <span className="text-small font-semibold text-text-muted">
            Why is the fee waived?
          </span>
          <input
            value={waiveNote}
            onChange={(e) => setWaiveNote(e.target.value)}
            className={fieldClass}
          />
        </label>
      )}
    </ActionDialog>
  );
}

/** ADM-BKG-03: move the booking to another worker of the same trade. */
export function ReassignDialog({
  booking,
  onClose,
  onDone,
}: {
  booking: BookingDetail;
  onClose: () => void;
  onDone: (message: string, next: BookingDetail) => void;
}) {
  const cands = getReassignCandidates(booking.id);
  const [partner, setPartner] = useState("");
  const [reason, setReason] = useState("");
  return (
    <ActionDialog
      title={`Reassign ${booking.ref}`}
      confirmLabel="Reassign worker"
      disabled={!partner || !reason.trim()}
      onConfirm={() => {
        const c = cands.find((x) => x.partner_id === partner);
        if (c)
          onDone(
            "Worker reassigned. Both workers were notified.",
            applyReassign(booking, c, reason.trim()),
          );
      }}
      onClose={onClose}
    >
      <p>
        {booking.worker?.name} is taken off this booking and the chosen worker
        is confirmed at once.
      </p>
      {cands.length === 0 && (
        <p className="text-text-muted">
          No other workers are available nearby.
        </p>
      )}
      {cands.length > 0 && (
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1 text-small font-semibold text-text-muted">
            New worker
          </legend>
          {cands.map((c) => (
            <label
              key={c.partner_id}
              className="flex items-center gap-2 rounded-field border border-line px-3 py-2"
            >
              <input
                type="radio"
                name="partner"
                disabled={!c.available}
                checked={partner === c.partner_id}
                onChange={() => setPartner(c.partner_id)}
              />
              <span className="flex-1">
                <span className="font-semibold">{c.name}</span>
                <span className="block text-small text-text-muted">
                  {c.rating?.toFixed(1)} · {c.distance_km.toFixed(1)} km ·{" "}
                  {c.load_today} jobs today
                  {!c.available && " · busy at this time"}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      <label className="flex flex-col gap-1">
        <span className="text-small font-semibold text-text-muted">Reason</span>
        <input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className={fieldClass}
        />
      </label>
    </ActionDialog>
  );
}
