"use client";

import { useState } from "react";
import { FileText } from "lucide-react";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { FilterBar, SelectField } from "@/components/ui/FilterBar";
import { Pill, type Tone } from "@/components/ui/Pill";
import { TextField } from "@/components/ui/TextField";
import {
  formatDate,
  formatDateTime,
  formatMoney,
  formatPhone,
} from "@/lib/format";
import { rupeesToPaise } from "@/lib/money";
import { ActionDialog } from "./ActionDialogs";
import { READ_ONLY_NOTE, quoteStatusLabel, scopeLabel } from "./labels";
import type { QuoteRequestRow, QuoteStatus } from "./types";

const tone = (s: QuoteStatus): Tone =>
  s === "accepted"
    ? "success"
    : s === "requested"
      ? "warning"
      : s === "declined" || s === "expired" || s === "canceled"
        ? "danger"
        : "neutral";

const statusOptions = [
  { value: "", label: "All" },
  ...(Object.keys(quoteStatusLabel) as QuoteStatus[]).map((s) => ({
    value: s,
    label: quoteStatusLabel[s],
  })),
];

type Dlg = null | { kind: "visit" | "submit"; row: QuoteRequestRow };

/** Small Quote requests tab (contract 14, an assumption): list, schedule visit, submit quote. */
export function QuoteRequests({
  canWrite,
  rows,
  onRowsChange,
}: {
  canWrite: boolean;
  rows: QuoteRequestRow[];
  onRowsChange: (rows: QuoteRequestRow[]) => void;
}) {
  const [status, setStatus] = useState<QuoteStatus | "">("");
  const [dlg, setDlg] = useState<Dlg>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const shown = rows.filter((r) => !status || r.status === status);
  const update = (id: string, patch: Partial<QuoteRequestRow>) =>
    onRowsChange(
      rows.map((r) => (r.booking_id === id ? { ...r, ...patch } : r)),
    );

  const done = (m: string) => {
    setDlg(null);
    setNotice(m);
  };

  const columns: Column<QuoteRequestRow>[] = [
    {
      key: "ref",
      header: "Request",
      cell: (r) => (
        <div className="flex flex-col">
          <span className="font-semibold">
            {r.ref} · {scopeLabel[r.scope]}
          </span>
          <span className="text-small text-text-muted">
            {[
              r.location.society_name,
              r.location.tower && `Tower ${r.location.tower}`,
              r.location.flat_no,
            ]
              .filter(Boolean)
              .join(", ")}
          </span>
        </div>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      cell: (r) => (
        <div className="flex flex-col">
          <span>{r.customer.name ?? "Customer"}</span>
          <span className="text-small text-text-muted">
            {formatPhone(r.customer.phone)}
          </span>
        </div>
      ),
    },
    {
      key: "visit",
      header: "Site visit",
      cell: (r) =>
        r.site_visit_at ? (
          formatDateTime(r.site_visit_at)
        ) : (
          <span className="text-small text-text-muted">
            Prefers{" "}
            {r.preferred_visit_days.map((d) => formatDate(d)).join(", ")}
          </span>
        ),
    },
    {
      key: "status",
      header: "Status",
      cell: (r) => (
        <div className="flex flex-col items-start gap-1">
          <Pill tone={tone(r.status)}>{quoteStatusLabel[r.status]}</Pill>
          {r.quoted_price_paise !== null && (
            <span className="text-small tabular-nums">
              {formatMoney(r.quoted_price_paise / 100)}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      cell: (r) => (
        <div className="flex gap-2">
          <Button
            variant="secondary"
            disabled={!canWrite || r.status !== "requested"}
            title={
              !canWrite
                ? READ_ONLY_NOTE
                : r.status !== "requested"
                  ? "A visit is already scheduled"
                  : undefined
            }
            onClick={() => setDlg({ kind: "visit", row: r })}
            aria-label={`Schedule visit for ${r.ref}`}
          >
            Schedule visit
          </Button>
          <Button
            disabled={
              !canWrite ||
              !(r.status === "requested" || r.status === "visit_scheduled")
            }
            title={!canWrite ? READ_ONLY_NOTE : "Submit the quote"}
            onClick={() => setDlg({ kind: "submit", row: r })}
            aria-label={`Submit quote for ${r.ref}`}
          >
            Submit quote
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      {!canWrite && <Banner tone="neutral">{READ_ONLY_NOTE}</Banner>}
      {notice && <Banner tone="success">{notice}</Banner>}
      <FilterBar aria-label="Quote filters">
        <SelectField
          id="qr-status"
          label="Status"
          value={status}
          onChange={(v) => setStatus(v as QuoteStatus | "")}
          options={statusOptions}
        />
      </FilterBar>
      <DataTable
        title="Quote requests"
        columns={columns}
        rows={shown}
        getRowId={(r) => r.booking_id}
        emptyMessage="No quote requests."
        emptyIcon={FileText}
      />
      {dlg?.kind === "visit" && (
        <VisitDialog
          row={dlg.row}
          onClose={() => setDlg(null)}
          onDone={done}
          onSave={(at) =>
            update(dlg.row.booking_id, {
              status: "visit_scheduled",
              site_visit_at: at,
            })
          }
        />
      )}
      {dlg?.kind === "submit" && (
        <SubmitDialog
          row={dlg.row}
          onClose={() => setDlg(null)}
          onDone={done}
          onSave={(paise) =>
            update(dlg.row.booking_id, {
              status: "quoted",
              quoted_price_paise: paise,
            })
          }
        />
      )}
    </div>
  );
}

function VisitDialog({
  row,
  onClose,
  onDone,
  onSave,
}: {
  row: QuoteRequestRow;
  onClose: () => void;
  onDone: (m: string) => void;
  onSave: (siteVisitAt: string) => void;
}) {
  const [at, setAt] = useState("");
  const [partner, setPartner] = useState("");
  return (
    <ActionDialog
      title={`Schedule site visit for ${row.ref}`}
      confirmLabel="Schedule visit"
      onClose={onClose}
      onDone={onDone}
      disabled={!at}
      run={() => {
        // datetime-local is India time; keep it as an instant.
        onSave(new Date(`${at}:00+05:30`).toISOString());
        return `Site visit scheduled for ${row.ref}. The customer is notified.`;
      }}
    >
      <TextField
        label="Visit date and time (IST)"
        type="datetime-local"
        value={at}
        onChange={(e) => setAt(e.target.value)}
      />
      <TextField
        label="Painter partner id (optional)"
        value={partner}
        onChange={(e) => setPartner(e.target.value)}
      />
    </ActionDialog>
  );
}

function SubmitDialog({
  row,
  onClose,
  onDone,
  onSave,
}: {
  row: QuoteRequestRow;
  onClose: () => void;
  onDone: (m: string) => void;
  onSave: (quotedPricePaise: number) => void;
}) {
  const [price, setPrice] = useState("");
  const [payout, setPayout] = useState("");
  const [start, setStart] = useState("");
  const [days, setDays] = useState("");
  const [note, setNote] = useState("");
  const pricePaise = rupeesToPaise(price);
  const payoutPaise = rupeesToPaise(payout);
  const priceErr = price && !pricePaise ? "Enter an amount above zero." : null;
  const payoutErr =
    payout && payoutPaise === null
      ? "Enter an amount."
      : pricePaise && payoutPaise !== null && payoutPaise > pricePaise
        ? "Worker payout cannot exceed the quoted price."
        : null;
  const ok = !!pricePaise && payoutPaise !== null && !payoutErr;
  return (
    <ActionDialog
      title={`Submit quote for ${row.ref}`}
      confirmLabel="Submit quote"
      onClose={onClose}
      onDone={onDone}
      disabled={!ok}
      run={() => {
        onSave(pricePaise!);
        return `Quote submitted for ${row.ref}. The customer is notified.`;
      }}
    >
      <p>
        The customer sees the quoted price. The worker payout stays internal.
      </p>
      <TextField
        label="Quoted price (₹, labor only)"
        inputMode="decimal"
        value={price}
        error={priceErr}
        onChange={(e) => setPrice(e.target.value)}
      />
      <TextField
        label="Worker payout (₹)"
        inputMode="decimal"
        value={payout}
        error={payoutErr}
        onChange={(e) => setPayout(e.target.value)}
      />
      <TextField
        label="Earliest start date (optional)"
        type="date"
        value={start}
        onChange={(e) => setStart(e.target.value)}
      />
      <TextField
        label="Valid for (days, optional)"
        type="number"
        min={1}
        value={days}
        onChange={(e) => setDays(e.target.value)}
      />
      <TextField
        label="Message to the customer (optional)"
        value={note}
        maxLength={300}
        onChange={(e) => setNote(e.target.value)}
      />
    </ActionDialog>
  );
}
