"use client";

import { useState } from "react";
import { CircleCheck } from "lucide-react";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { FilterBar, SelectField } from "@/components/ui/FilterBar";
import { KpiRow, KpiTile } from "@/components/ui/KpiTile";
import { Pill } from "@/components/ui/Pill";
import { Tabs } from "@/components/ui/Tabs";

import { formatTime } from "@/lib/format";
import { BookingPanel } from "./BookingPanel";
import {
  bookingPanels,
  candidateLists,
  queueItems,
  quoteRequests,
} from "./data";
import { syncQueueItem } from "./logic";
import type {
  DispatchPanel,
  QueueItem,
  QueueReason,
  QueueSeverity,
} from "./types";
import { QuoteRequests } from "./QuoteRequests";
import {
  ageText,
  canWriteDispatch,
  reasonLabel,
  severityPill,
  startsInText,
  tradeName,
} from "./labels";
import { useStaffUser } from "@/lib/useStaffUser";

const PAGE_SIZE = 20;

const severityOptions = [
  { value: "", label: "All" },
  { value: "urgent", label: "Urgent" },
  { value: "late", label: "Late" },
  { value: "unfilled", label: "Unfilled" },
];
const reasonOptions = [
  { value: "", label: "All" },
  ...(Object.keys(reasonLabel) as QueueReason[])
    .filter((r) => r !== "late_worker") // reserved for M5
    .map((r) => ({ value: r, label: reasonLabel[r] })),
];

/** ADM-DSP-01..04: dispatch desk on static dummy data; buttons follow the demo user's role. */
export function DispatchDesk() {
  const staffUser = useStaffUser();
  const canWrite = canWriteDispatch(staffUser.staff_role);
  const [tab, setTab] = useState<"queue" | "quotes">("queue");
  const [severity, setSeverity] = useState<QueueSeverity | "">("");
  const [reason, setReason] = useState<QueueReason | "">("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const [queue, setQueue] = useState<QueueItem[]>(queueItems);
  const [panels, setPanels] =
    useState<Record<string, DispatchPanel>>(bookingPanels);
  const [quotes, setQuotes] = useState(quoteRequests);

  const filtered = queue.filter(
    (i) =>
      (!severity || i.severity === severity) &&
      (!reason || i.reason === reason),
  );
  const items = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const activeId =
    selected && items.some((i) => i.booking_id === selected)
      ? selected
      : (items[0]?.booking_id ?? null);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const counts = {
    urgent: queue.filter((i) => i.severity === "urgent").length,
    late: queue.filter((i) => i.severity === "late").length,
    unfilled: queue.filter((i) => i.severity === "unfilled").length,
  };

  const changePanel = (next: DispatchPanel) => {
    const id = next.booking.id;
    setPanels((all) => ({ ...all, [id]: next }));
    setQueue((rows) =>
      rows.flatMap((r) => {
        if (r.booking_id !== id) return [r];
        const synced = syncQueueItem(r, next);
        return synced ? [synced] : [];
      }),
    );
  };

  const columns: Column<QueueItem>[] = [
    {
      key: "booking",
      header: "Booking",
      cell: (i) => (
        <div className="flex flex-col">
          <span className="font-semibold">{i.title.en}</span>
          <span className="text-small text-text-muted">
            {i.ref} · {i.detail}
          </span>
          {i.missing.length > 0 && (
            <span className="text-small font-semibold">
              Missing:{" "}
              {i.missing
                .map((m) => `${m.count} ${tradeName(m.trade).toLowerCase()}`)
                .join(", ")}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "severity",
      header: "Severity",
      cell: (i) => (
        <div className="flex flex-col items-start gap-1">
          <Pill tone={severityPill[i.severity].tone}>
            {severityPill[i.severity].label}
          </Pill>
          <span className="text-small text-text-muted">
            {reasonLabel[i.reason]}
          </span>
        </div>
      ),
    },
    {
      key: "slot",
      header: "Slot",
      cell: (i) => (
        <div className="flex flex-col">
          <span>{i.slot_start ? formatTime(i.slot_start) : "No slot"}</span>
          <span className="text-small text-text-muted">
            {startsInText(i.starts_in_minutes)}
          </span>
        </div>
      ),
    },
    {
      key: "age",
      header: "In queue",
      numeric: true,
      cell: (i) => (
        <div className="flex flex-col items-end">
          <span>{ageText(i.age_minutes)}</span>
          <span className="text-small text-text-muted">
            {i.offers_sent} offers · {i.rounds} rounds
          </span>
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <Tabs
        label="Dispatch sections"
        value={tab}
        onChange={(t) => setTab(t as "queue" | "quotes")}
        items={[
          {
            id: "queue",
            label: "At-risk queue",
            count: queue.length,
          },
          { id: "quotes", label: "Quote requests" },
        ]}
      />

      {tab === "quotes" ? (
        <QuoteRequests
          canWrite={canWrite}
          rows={quotes}
          onRowsChange={setQuotes}
        />
      ) : (
        <>
          {!canWrite && (
            <Banner tone="neutral">
              You can view the queue and log customer calls. Assigning, offering
              and other changes need the Ops role.
            </Banner>
          )}
          <KpiRow>
            <KpiTile
              label="Urgent"
              value={counts.urgent}
              tone={counts.urgent ? "bad" : "neutral"}
              footnote="Starts within 2 hours"
            />
            <KpiTile
              label="Late"
              value={counts.late}
              footnote="Worker running late"
            />
            <KpiTile
              label="Unfilled"
              value={counts.unfilled}
              tone={counts.unfilled ? "watch" : "neutral"}
              footnote="No worker yet"
            />
          </KpiRow>
          <FilterBar aria-label="Queue filters">
            <SelectField
              id="dsp-severity"
              label="Severity"
              value={severity}
              onChange={(v) => {
                setSeverity(v as QueueSeverity | "");
                setPage(1);
              }}
              options={severityOptions}
            />
            <SelectField
              id="dsp-reason"
              label="Reason"
              value={reason}
              onChange={(v) => {
                setReason(v as QueueReason | "");
                setPage(1);
              }}
              options={reasonOptions}
            />
          </FilterBar>
          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
            <DataTable
              title="At-risk bookings"
              columns={columns}
              rows={items}
              getRowId={(i) => i.booking_id}
              selectedId={activeId}
              onRowClick={(i) => setSelected(i.booking_id)}
              rowLabel={(i) => `Open ${i.ref}`}
              emptyMessage="Queue empty. Every booking has a worker or is still matching."
              emptyIcon={CircleCheck}
              footer={
                pages > 1 ? (
                  <div className="flex w-full items-center justify-between text-body-s">
                    <span className="text-text-muted">
                      Page {page} of {pages}
                    </span>
                    <span className="flex gap-2">
                      <Button
                        variant="secondary"
                        disabled={page <= 1}
                        onClick={() => setPage((n) => n - 1)}
                      >
                        Previous
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={page >= pages}
                        onClick={() => setPage((n) => n + 1)}
                      >
                        Next
                      </Button>
                    </span>
                  </div>
                ) : undefined
              }
            />
            {activeId && panels[activeId] ? (
              <BookingPanel
                key={activeId}
                panel={panels[activeId]}
                candidateLists={candidateLists[activeId] ?? {}}
                canWrite={canWrite}
                onChange={changePanel}
              />
            ) : (
              <p className="rounded-panel border border-line bg-surface p-6 text-center text-body text-text-muted">
                Select a booking to see its details.
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
