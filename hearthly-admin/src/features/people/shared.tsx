"use client";

import { useState } from "react";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { fieldClass } from "@/components/ui/FilterBar";

export const labelClass =
  "text-small font-semibold text-text-muted flex flex-col gap-1";

/** Previous/next footer shared by the people lists. */
export function Pager({
  page,
  pages,
  onPage,
  text,
}: {
  page: number;
  pages: number;
  onPage: (p: number) => void;
  text: string;
}) {
  return (
    <>
      <span className="text-caption text-text-muted">{text}</span>
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          aria-label="Previous page"
        >
          Previous
        </Button>
        <span className="text-caption text-text-muted">
          Page {page} of {pages}
        </span>
        <Button
          variant="secondary"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
          aria-label="Next page"
        >
          Next
        </Button>
      </div>
    </>
  );
}

/**
 * Confirm dialog with an optional required reason. Stays open on failure with a
 * danger banner and retry; closes through onDone(message) on success.
 */
export function ConfirmDialog({
  title,
  confirmLabel,
  destructive,
  reasonLabel,
  run,
  onClose,
  onDone,
  children,
}: {
  title: string;
  confirmLabel: string;
  destructive?: boolean;
  /** When set, a reason textarea is shown and required. */
  reasonLabel?: string;
  run: (reason: string) => Promise<string>;
  onClose: () => void;
  onDone: (message: string) => void;
  children?: React.ReactNode;
}) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      onDone(await run(reason.trim()));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog title={title} onClose={onClose} busy={busy}>
      <div className="flex flex-col gap-3 text-body-s">
        {children}
        {reasonLabel && (
          <label className={labelClass}>
            {reasonLabel}
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className={`${fieldClass} h-auto resize-none py-2 font-normal`}
            />
          </label>
        )}
      </div>
      {error && (
        <Banner tone="danger" onRetry={() => void submit()}>
          {error}
        </Banner>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button
          variant={destructive ? "destructive" : "primary"}
          loading={busy}
          disabled={reasonLabel ? reason.trim().length === 0 : false}
          onClick={() => void submit()}
        >
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}

/** Success line that sits above a page until dismissed by the next action. */
export function Flash({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <Banner tone="success" className="mb-4">
      {message}
    </Banner>
  );
}

export const errorMessage = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong.";
