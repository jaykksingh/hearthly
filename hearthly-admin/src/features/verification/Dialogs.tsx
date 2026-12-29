"use client";

import { useState } from "react";
import type { DocumentKind } from "./types";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { fieldClass } from "@/components/ui/FilterBar";

export const documentOptions: { value: DocumentKind; label: string }[] = [
  { value: "aadhaar", label: "Aadhaar (DigiLocker)" },
  { value: "selfie", label: "Selfie" },
  { value: "upi", label: "UPI ID proof" },
  { value: "police_form", label: "Police verification form" },
  { value: "other", label: "Other" },
];

export const NOTE_MAX = 500;

const area =
  "w-full rounded-field border border-line bg-surface p-3 text-body-s text-ink";

export function RejectDialog({
  name,
  pending,
  error,
  onCancel,
  onConfirm,
}: {
  name: string;
  pending?: boolean;
  /** The last try failed: the text stays so it can be sent again. */
  error?: string | null;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const ok = reason.trim().length > 0;
  return (
    <Dialog title={`Reject ${name}?`} onClose={onCancel} busy={pending}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (ok) onConfirm(reason.trim());
        }}
      >
        <label className="flex flex-col gap-1.5">
          <span className="text-body-s font-semibold">Reason</span>
          <textarea
            required
            rows={4}
            maxLength={NOTE_MAX}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className={area}
          />
          <span className="text-caption text-text-muted">
            The worker gets this reason by SMS.
          </span>
        </label>
        {error && <Banner tone="danger">{error}</Banner>}
        <div className="flex flex-wrap justify-end gap-2.5">
          <Button variant="secondary" disabled={pending} onClick={onCancel}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="destructive"
            disabled={!ok}
            loading={pending}
          >
            Reject worker
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function DocumentDialog({
  name,
  pending,
  error,
  onCancel,
  onConfirm,
}: {
  name: string;
  pending?: boolean;
  /** The last try failed: the text stays so it can be sent again. */
  error?: string | null;
  onCancel: () => void;
  onConfirm: (document: DocumentKind, note?: string) => void;
}) {
  const [document, setDocument] = useState<DocumentKind>(
    documentOptions[0].value,
  );
  const [note, setNote] = useState("");
  return (
    <Dialog
      title={`Ask ${name} for a document`}
      onClose={onCancel}
      busy={pending}
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          onConfirm(document, note.trim() || undefined);
        }}
      >
        <label className="flex flex-col gap-1.5">
          <span className="text-body-s font-semibold">Document</span>
          <select
            value={document}
            onChange={(e) => setDocument(e.target.value as DocumentKind)}
            className={fieldClass}
          >
            {documentOptions.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-body-s font-semibold">Note (optional)</span>
          <textarea
            rows={3}
            maxLength={NOTE_MAX}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={area}
          />
          <span className="text-caption text-text-muted">
            The worker gets an SMS asking for it.
          </span>
        </label>
        {error && <Banner tone="danger">{error}</Banner>}
        <div className="flex flex-wrap justify-end gap-2.5">
          <Button variant="secondary" disabled={pending} onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" loading={pending}>
            Send request
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
