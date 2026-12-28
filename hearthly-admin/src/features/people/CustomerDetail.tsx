"use client";

import { DEMO_NOW_ISO } from "@/lib/demo-user";
import Link from "next/link";
import { useState } from "react";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { fieldClass } from "@/components/ui/FilterBar";
import { KpiRow, KpiTile } from "@/components/ui/KpiTile";
import { Panel } from "@/components/ui/Panel";
import { Pill, SampleDataPill } from "@/components/ui/Pill";
import type { CustomerBooking, CustomerDetail as Detail } from "./types";
import { formatDate, formatMoney, formatPhone, initials } from "@/lib/format";
import { EmptyState } from "@/components/ui/EmptyState";
import { customerDetail } from "./data";
import { riskPill } from "./logic";
import { labelClass } from "./shared";

const statusPill = {
  in_progress: { label: "In progress", tone: "warning" },
  done: { label: "Done", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
} as const;

const riskBox = {
  none: "border-leaf bg-leaf-soft text-leaf-text",
  watching: "border-line bg-indigo-soft text-ink",
  gone_quiet: "border-rose bg-rose-soft text-rose-text",
} as const;

/** ADM-CUS-02: Customer 360. */
export function CustomerDetail({ id }: { id: string }) {
  const d = customerDetail(id);
  return (
    <div className="flex flex-col gap-5">
      <Link
        href="/customers"
        className="text-caption text-text-muted hover:underline"
      >
        Customers / {d?.full_name ?? "Not found"}
      </Link>
      {d ? (
        <Body d={d} />
      ) : (
        <Panel>
          <EmptyState
            message="This customer does not exist."
            action={
              <Link href="/customers" className="font-semibold underline">
                Back to customers
              </Link>
            }
          />
        </Panel>
      )}
    </div>
  );
}

function Body({ d }: { d: Detail }) {
  const cols: Column<CustomerBooking>[] = [
    {
      key: "ref",
      header: "ID",
      cell: (b) => <span className="font-semibold">{b.ref}</span>,
    },
    { key: "when", header: "When", cell: (b) => formatDate(b.at) },
    { key: "cat", header: "Category", cell: (b) => b.category },
    { key: "w", header: "Worker", cell: (b) => b.worker },
    {
      key: "amt",
      header: "Amount",
      numeric: true,
      cell: (b) => formatMoney(b.amount),
    },
    {
      key: "st",
      header: "Status",
      cell: (b) => (
        <Pill tone={statusPill[b.status].tone}>
          {statusPill[b.status].label}
        </Pill>
      ),
    },
  ];
  const since = new Intl.DateTimeFormat("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(d.customer_since));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div
            role="img"
            aria-label="Customer initials"
            className="grid size-16 place-items-center rounded-full bg-indigo-soft text-screen-title font-bold"
          >
            {initials(d.full_name)}
          </div>
          <div className="flex flex-col">
            <h1 className="font-display text-page-title font-bold">
              {d.full_name}
            </h1>
            <span className="text-text-muted">
              {formatPhone(d.phone)} · customer since {since} · {d.language}
            </span>
          </div>
        </div>
        <SampleDataPill />
      </div>

      <div className="flex flex-wrap items-start gap-4">
        <div className="flex min-w-0 flex-[2_1_520px] flex-col gap-4">
          <KpiRow>
            <KpiTile label="Bookings" value={d.stats.bookings} />
            <KpiTile label="Spent so far" value={formatMoney(d.stats.spent)} />
            <KpiTile
              label="Average rating given"
              value={d.stats.avg_rating_given ?? "-"}
            />
          </KpiRow>
          <DataTable
            title="Booking history"
            columns={cols}
            rows={d.bookings}
            getRowId={(b) => b.id}
            emptyMessage="No bookings yet."
            footer={
              <span className="text-caption text-text-muted">
                Showing {d.bookings.length} of {d.bookings_total} bookings
              </span>
            }
          />
          <div className="flex flex-wrap gap-4">
            <Panel
              title="Payments"
              className="min-w-64 flex-1"
              bodyClassName="flex flex-col gap-2 p-4 text-body-s"
            >
              <Row k="UPI AutoPay" v={d.payments.autopay} />
              <Row k="Last payment" v={d.payments.last_payment ?? "None"} />
              <Row k="Refunds" v={d.payments.refunds} />
              <Row
                k="Tips given"
                v={`${formatMoney(d.payments.tips_given)} total`}
              />
            </Panel>
            <Panel
              title="Disputes"
              className="min-w-64 flex-1"
              bodyClassName="flex flex-col gap-2 p-4 text-body-s"
            >
              {d.disputes.length === 0 ? (
                <span className="text-text-muted">No disputes.</span>
              ) : (
                d.disputes.map((x) => (
                  <div key={x.id} className="flex flex-col gap-1">
                    <div className="flex items-start justify-between gap-2">
                      <span>{x.title}</span>
                      <Pill
                        tone={x.status === "resolved" ? "success" : "warning"}
                      >
                        {x.status === "resolved" ? "Resolved" : "Open"}
                      </Pill>
                    </div>
                    {x.resolution && (
                      <span className="text-caption text-text-muted">
                        {x.resolution}
                      </span>
                    )}
                  </div>
                ))
              )}
              <span className="text-caption text-text-muted">
                {d.disputes.length} dispute{d.disputes.length === 1 ? "" : "s"}{" "}
                in {d.stats.bookings} bookings.
              </span>
            </Panel>
          </div>
        </div>

        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
          <section
            className={`flex flex-col gap-2 rounded-panel border p-4 ${riskBox[d.risk.level]}`}
          >
            <span className="text-eyebrow font-bold tracking-wider uppercase">
              Off-app risk
            </span>
            <h2 className="font-display text-screen-title font-bold">
              {d.risk.headline}
            </h2>
            <p className="text-body-s">{d.risk.detail}</p>
            <span className="sr-only">{riskPill[d.risk.level].label}</span>
          </section>
          <Panel
            title="Profile and addresses"
            bodyClassName="flex flex-col gap-3 p-4 text-body-s"
          >
            {d.addresses.map((a, i) => (
              <div
                key={a.label}
                className={`flex flex-col ${i ? "border-t border-line pt-3" : ""}`}
              >
                <span className="text-small text-text-muted">{a.label}</span>
                <span>{a.line}</span>
                {a.note && (
                  <span className="text-small text-text-muted">{a.note}</span>
                )}
              </div>
            ))}
          </Panel>
          <Panel
            title="Regular help"
            bodyClassName="flex flex-col gap-2 p-4 text-body-s"
          >
            {d.regular_help.length === 0 && (
              <span className="text-text-muted">No regular help.</span>
            )}
            {d.regular_help.map((h) => (
              <div key={h.trade} className="flex flex-col gap-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-col">
                    <b>
                      {h.trade} · {h.worker}
                    </b>
                    <span className="text-caption text-text-muted">
                      {h.schedule} · {h.rate}
                    </span>
                  </div>
                  <Pill tone={h.active ? "success" : "warning"}>
                    {h.active ? "Active" : "Paused"}
                  </Pill>
                </div>
                {h.substitute && (
                  <span className="text-caption text-text-muted">
                    Substitute: {h.substitute}
                  </span>
                )}
              </div>
            ))}
          </Panel>
          <Notes initial={d.notes} />
        </div>
      </div>
    </>
  );
}

const Row = ({ k, v }: { k: string; v: string }) => (
  <div className="flex justify-between gap-3">
    <span>{k}</span>
    <span className="text-right">{v}</span>
  </div>
);

function Notes({ initial }: { initial: Detail["notes"] }) {
  const [notes, setNotes] = useState(initial);
  const [text, setText] = useState("");
  const [saved, setSaved] = useState(false);
  function save() {
    setNotes((n) => [
      {
        id: `cn-${n.length + 1}`,
        body: text.trim(),
        author: "You (ops)",
        created_at: DEMO_NOW_ISO,
      },
      ...n,
    ]);
    setText("");
    setSaved(true);
  }
  return (
    <Panel title="Notes" bodyClassName="flex flex-col gap-3 p-4">
      {saved && <Banner tone="success">Note saved.</Banner>}
      {notes.map((n) => (
        <div
          key={n.id}
          className="flex flex-col gap-0.5 rounded-control bg-page px-3 py-2.5 text-caption"
        >
          <span>{n.body}</span>
          <span className="text-eyebrow text-text-muted">
            {n.author} · {formatDate(n.created_at)}
          </span>
        </div>
      ))}
      <label className={labelClass}>
        Add a note
        <textarea
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Visible to staff only"
          className={`${fieldClass} h-auto resize-none py-2 font-normal`}
        />
      </label>
      <div className="flex flex-wrap gap-2.5">
        <Button disabled={!text.trim()} onClick={save}>
          Save note
        </Button>
        <Button
          variant="secondary"
          disabled
          aria-label="Call customer (phone is masked in this console)"
        >
          Call customer
        </Button>
      </div>
    </Panel>
  );
}
