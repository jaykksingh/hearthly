"use client";

import { DEMO_NOW } from "@/lib/demo-user";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { TextField } from "@/components/ui/TextField";
import { TextArea } from "./fields";
import { istInputToIso, toIstInput, validateEffectiveFrom } from "./logic";

export function PublishDialog({
  categoryName,
  count,
  onClose,
  onDone,
}: {
  categoryName: string;
  count: number;
  onClose: () => void;
  /** Called with the effective time (ISO) and the change note. */
  onDone: (effectiveIso: string, note: string) => void;
}) {
  // Default: the next full minute plus 5, in IST.
  const [when, setWhen] = useState(() => toIstInput(DEMO_NOW + 5 * 60_000));
  const [minWhen] = useState(() => toIstInput(DEMO_NOW));
  const [note, setNote] = useState("");
  const [whenErr, setWhenErr] = useState<string | null>(null);
  const [noteErr, setNoteErr] = useState<string | null>(null);

  const submit = () => {
    const we = validateEffectiveFrom(when);
    const ne = note.trim() ? null : "Add a note for the change history.";
    setWhenErr(we);
    setNoteErr(ne);
    if (we || ne) return;
    onDone(istInputToIso(when)!, note.trim());
  };

  return (
    <Dialog title="Publish changes" onClose={onClose}>
      <p className="text-body-s text-text-muted">
        {count} unpublished {count === 1 ? "change" : "changes"} in{" "}
        {categoryName} go live at the time below (IST).
      </p>
      <TextField
        label="Effective date and time (IST)"
        type="datetime-local"
        value={when}
        min={minWhen}
        onChange={(e) => setWhen(e.target.value)}
        error={whenErr}
      />
      <TextArea
        label="Note (required)"
        value={note}
        onChange={setNote}
        error={noteErr}
      />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={submit}>Publish changes</Button>
      </div>
    </Dialog>
  );
}

export function DiscardDialog({
  count,
  onClose,
  onDone,
}: {
  count: number;
  onClose: () => void;
  onDone: () => void;
}) {
  return (
    <Dialog title="Discard changes?" onClose={onClose}>
      <p className="text-body-s">
        This removes {count} unpublished {count === 1 ? "change" : "changes"}{" "}
        and goes back to the published prices. It cannot be undone.
      </p>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Keep editing
        </Button>
        <Button variant="destructive" onClick={onDone}>
          Discard
        </Button>
      </div>
    </Dialog>
  );
}
