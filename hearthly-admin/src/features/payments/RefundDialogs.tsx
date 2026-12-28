"use client";

import { useState } from "react";
import { Banner } from "@/components/ui/Banner";
import { fieldClass } from "@/components/ui/FilterBar";
import { TextField } from "@/components/ui/TextField";
import { ActionDialog } from "@/features/ops/ActionDialog";
import { parseRefundAmount, refundableFor, rupees } from "./logic";
import type { RefundRow } from "./types";

/** ADM-FIN-03: raise a refund. It waits for a second person to approve (maker-checker). */
export function IssueRefundDialog({
  initialRef = "",
  refunds,
  onSubmit,
  onClose,
}: {
  initialRef?: string;
  refunds: RefundRow[];
  /** Returns an error message, or null when the refund was raised. */
  onSubmit: (a: {
    booking_ref: string;
    amount_paise: number;
    reason: string;
  }) => string | null;
  onClose: () => void;
}) {
  const [ref, setRef] = useState(initialRef);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const max = ref.trim() ? refundableFor(ref, refunds) : null;
  const parsed = amount ? parseRefundAmount(amount, max) : null;
  const amountError = parsed && "error" in parsed ? parsed.error : null;
  const refError =
    ref.trim().length >= 4 && max === null
      ? "No paid booking with that reference."
      : null;
  return (
    <ActionDialog
      title="Issue refund"
      confirmLabel="Send for approval"
      disabled={
        !ref.trim() || !parsed || !!amountError || !!refError || !reason.trim()
      }
      onConfirm={() => {
        if (!parsed || "error" in parsed) return;
        setError(
          onSubmit({
            booking_ref: ref.trim(),
            amount_paise: parsed.paise,
            reason: reason.trim(),
          }),
        );
      }}
      onClose={onClose}
    >
      <p>
        A second finance user must approve before money moves. You cannot
        approve your own request.
      </p>
      <TextField
        label="Booking"
        value={ref}
        onChange={(e) => setRef(e.target.value)}
        placeholder="BK-48251"
        error={refError}
      />
      <TextField
        label="Amount (₹)"
        inputMode="decimal"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        error={amountError}
        helper={max ? `Refundable: ${rupees(max)}` : undefined}
      />
      <label className="flex flex-col gap-1.5">
        <span className="text-body-s font-semibold">Reason</span>
        <textarea
          rows={2}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className={`${fieldClass} h-auto py-2`}
        />
      </label>
      {error && <Banner tone="danger">{error}</Banner>}
    </ActionDialog>
  );
}

export function ApproveRefundDialog({
  refund,
  onConfirm,
  onClose,
}: {
  refund: RefundRow;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <ActionDialog
      title={`Approve ${rupees(refund.amount_paise)} refund?`}
      confirmLabel="Approve and refund"
      onConfirm={onConfirm}
      onClose={onClose}
    >
      <p>
        {refund.customer_name} gets {rupees(refund.amount_paise)} back by UPI
        for {refund.title} ({refund.booking_ref}). This cannot be undone.
      </p>
      <p className="text-text-muted">
        Requested by {refund.requested_by.name}: {refund.reason}
      </p>
    </ActionDialog>
  );
}

export function RejectRefundDialog({
  refund,
  onConfirm,
  onClose,
}: {
  refund: RefundRow;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState("");
  return (
    <ActionDialog
      title={`Reject ${rupees(refund.amount_paise)} refund?`}
      confirmLabel="Reject refund"
      destructive
      disabled={!reason.trim()}
      onConfirm={() => onConfirm(reason.trim())}
      onClose={onClose}
    >
      <p>
        {refund.customer_name} · {refund.title} ({refund.booking_ref})
      </p>
      <label className="flex flex-col gap-1.5">
        <span className="text-body-s font-semibold">
          Reason (shared with the requester)
        </span>
        <textarea
          rows={2}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className={`${fieldClass} h-auto py-2`}
        />
      </label>
    </ActionDialog>
  );
}
