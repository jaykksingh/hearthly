"use client";

import { useState } from "react";
import { CircleCheck, SearchX } from "lucide-react";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { FilterBar, SearchField } from "@/components/ui/FilterBar";
import { KpiRow, KpiTile } from "@/components/ui/KpiTile";
import { Pager } from "@/components/ui/Pager";
import { Panel } from "@/components/ui/Panel";
import { Pill, SampleDataPill, type Tone } from "@/components/ui/Pill";
import { Tabs } from "@/components/ui/Tabs";
import { ActionDialog } from "@/features/ops/ActionDialog";

import { rupees } from "@/features/payments/logic";
import { formatTime } from "@/lib/format";
import { PAYOUT_BASE, seedBatches, seedPayouts } from "./data";
import {
  batchNote,
  canManagePayouts,
  failureText,
  filterPayouts,
  isRetryable,
  payoutKpis,
  payoutTabs,
  retryAll,
  retryPayout,
} from "./logic";
import type { PayoutRow, PayoutStatus } from "./types";
import { useStaffUser } from "@/lib/useStaffUser";

const PAGE_SIZE = 10;
const statusPill: Record<PayoutStatus, { label: string; tone: Tone }> = {
  sent: { label: "Sent", tone: "success" },
  pending: { label: "Pending", tone: "warning" },
  failed: { label: "Failed", tone: "danger" },
};
const batchPill = {
  sent: { label: "Sent", tone: "success" as Tone },
  failed_some: { label: "", tone: "warning" as Tone },
  scheduled: { label: "Scheduled", tone: "neutral" as Tone },
};

/** ADM-FIN-01: payouts list by status with retry for failures. */
export function PayoutsDesk() {
  const staffUser = useStaffUser();
  const canAct = canManagePayouts(staffUser.staff_role);
  const [list, setList] = useState<PayoutRow[]>(seedPayouts);
  const [retried, setRetried] = useState<ReadonlySet<string>>(new Set());
  const [asked, setAsked] = useState<ReadonlySet<string>>(new Set());
  const [tab, setTab] = useState<"all" | PayoutStatus>("all");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [confirmAll, setConfirmAll] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const batches = useState(seedBatches)[0];

  const { rows, counts } = filterPayouts(list, tab, q);
  const items = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const failed = list.filter((p) => p.status === "failed");
  const kpi = payoutKpis(list, retried);
  const retryable = failed.filter(isRetryable);
  const shown = failed.slice(0, 2);
  const rest = failed.slice(2);

  const doRetry = (p: PayoutRow) => {
    setList((l) => retryPayout(l, p.id));
    setRetried((s) => new Set(s).add(p.id));
    setNotice(
      `${p.worker.name}'s payout of ${rupees(p.amount_paise)} moved to the 6:00 PM batch.`,
    );
  };

  const columns: Column<PayoutRow>[] = [
    { key: "worker", header: "Worker", cell: (p) => p.worker.name },
    { key: "upi", header: "UPI ID", cell: (p) => p.upi_masked },
    { key: "jobs", header: "Jobs", numeric: true, cell: (p) => p.jobs },
    {
      key: "amount",
      header: "Amount",
      numeric: true,
      cell: (p) => rupees(p.amount_paise),
    },
    {
      key: "utr",
      header: "UTR",
      cell: (p) =>
        p.utr ?? (
          <span className="text-text-muted">
            {p.status === "pending" && p.due_at
              ? `Due ${formatTime(p.due_at)}`
              : "None"}
          </span>
        ),
    },
    {
      key: "status",
      header: "Status",
      cell: (p) => (
        <Pill tone={statusPill[p.status].tone}>
          {statusPill[p.status].label}
        </Pill>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="-mt-3 flex justify-end">
        <SampleDataPill />
      </div>
      {notice && <Banner tone="success">{notice}</Banner>}
      {!canAct && (
        <Banner tone="neutral">
          Payouts are managed by Finance. You can view them here.
        </Banner>
      )}

      <KpiRow>
        <KpiTile
          label="Sent today"
          value={rupees(kpi.sent_paise)}
          tone="good"
          footnote={`${kpi.sent_count} payouts`}
        />
        <KpiTile
          label="Pending"
          value={rupees(kpi.pending_paise)}
          tone="watch"
          footnote={`${kpi.pending_count} payouts, next batch 6:00 PM`}
        />
        <KpiTile
          label="Failed"
          value={rupees(kpi.failed_paise)}
          tone={kpi.failed_count ? "bad" : "good"}
          footnote={
            kpi.failed_count
              ? `${kpi.failed_count} payouts need action`
              : "No failures"
          }
        />
        <KpiTile
          label="Tips passed on"
          value={rupees(PAYOUT_BASE.tips_paise)}
          footnote="100% goes to the worker"
        />
      </KpiRow>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel title="Payout batches today">
          <ul>
            {batches.map((b) => {
              const bp = batchPill[b.status];
              return (
                <li
                  key={b.id}
                  className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3 first:border-t-0"
                >
                  <span className="w-20 font-bold tabular-nums">
                    {formatTime(b.scheduled_at)}
                  </span>
                  <div className="flex min-w-36 flex-1 flex-col leading-snug">
                    <span className="font-semibold">
                      {b.amount_paise === null
                        ? "Last batch of the day"
                        : `${b.payouts + (b.status === "scheduled" ? [...retried].filter((id) => list.find((p) => p.id === id)?.status === "pending").length : 0)} payouts · ${rupees(b.amount_paise)}`}
                    </span>
                    <span className="text-body-s text-text-muted">
                      {batchNote(b, failed.length)}
                    </span>
                  </div>
                  <Pill tone={bp.tone}>
                    {b.status === "failed_some"
                      ? failed.length
                        ? `${failed.length} failed`
                        : "Sent"
                      : bp.label}
                  </Pill>
                </li>
              );
            })}
          </ul>
        </Panel>

        <section
          className={`min-w-0 rounded-panel border bg-surface ${failed.length ? "border-rose" : "border-line"}`}
        >
          <header className="border-b border-line px-4 py-3.5">
            <h2
              className={`text-body-l font-bold ${failed.length ? "text-rose-text" : ""}`}
            >
              Failed payouts · {failed.length}
            </h2>
          </header>
          {failed.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
              <CircleCheck size={28} className="text-leaf" aria-hidden />
              <p className="text-text-muted">
                No failed payouts. Every payout today went through.
              </p>
            </div>
          ) : (
            <ul>
              {shown.map((p) => (
                <li
                  key={p.id}
                  className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3 first:border-t-0"
                >
                  <div className="flex min-w-48 flex-1 flex-col leading-snug">
                    <span className="font-semibold">
                      {p.worker.name} · {rupees(p.amount_paise)} ·{" "}
                      {p.upi_masked}
                    </span>
                    <span className="text-body-s text-rose-text">
                      {p.failure ? failureText[p.failure] : ""}
                    </span>
                  </div>
                  {canAct && (
                    <>
                      <Button
                        variant="secondary"
                        disabled={!isRetryable(p)}
                        onClick={() => doRetry(p)}
                      >
                        {isRetryable(p) ? "Retry" : "Retry (update UPI first)"}
                      </Button>
                      {asked.has(p.id) ? (
                        <Pill tone="success">UPI update requested</Pill>
                      ) : (
                        <Button
                          onClick={() => {
                            setAsked((s) => new Set(s).add(p.id));
                            setNotice(
                              `${p.worker.name} was asked to update their UPI ID.`,
                            );
                          }}
                        >
                          Ask worker to update UPI
                        </Button>
                      )}
                    </>
                  )}
                </li>
              ))}
              {rest.length > 0 && (
                <li className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3">
                  <div className="flex min-w-48 flex-1 flex-col leading-snug">
                    <span className="font-semibold">
                      {rest.length} more ·{" "}
                      {rupees(rest.reduce((a, p) => a + p.amount_paise, 0))}
                    </span>
                    <span className="text-body-s text-text-muted">
                      {[
                        ...new Set(
                          rest.map((p) =>
                            p.failure ? failureText[p.failure] : "",
                          ),
                        ),
                      ].join(", ")}
                    </span>
                  </div>
                  {canAct && (
                    <Button
                      variant="secondary"
                      disabled={retryable.length === 0}
                      onClick={() => setConfirmAll(true)}
                    >
                      Retry all {retryable.length}
                    </Button>
                  )}
                </li>
              )}
            </ul>
          )}
        </section>
      </div>

      <FilterBar aria-label="Payout filters">
        <SearchField
          id="po-search"
          value={q}
          onChange={(v) => {
            setQ(v);
            setPage(1);
          }}
          placeholder="Worker, UPI ID or UTR"
        />
      </FilterBar>
      <Tabs
        label="Payout status"
        value={tab}
        onChange={(t) => {
          setTab(t as "all" | PayoutStatus);
          setPage(1);
        }}
        items={payoutTabs.map((t) => ({ ...t, count: counts[t.id] }))}
      />
      <DataTable
        title="Payouts today"
        columns={columns}
        rows={items}
        getRowId={(p) => p.id}
        emptyIcon={SearchX}
        emptyMessage={
          tab === "failed" && !q ? "No failed payouts." : "No payouts match."
        }
        footer={
          rows.length > 0 ? (
            <Pager
              page={page}
              pageSize={PAGE_SIZE}
              total={rows.length}
              onPage={setPage}
            />
          ) : undefined
        }
      />

      {confirmAll && (
        <ActionDialog
          title={`Retry ${retryable.length} failed payouts?`}
          confirmLabel={`Retry all ${retryable.length}`}
          onClose={() => setConfirmAll(false)}
          onConfirm={() => {
            const r = retryAll(list);
            setList(r.list);
            setRetried((s) => {
              const n = new Set(s);
              retryable.forEach((p) => n.add(p.id));
              return n;
            });
            setNotice(
              `${r.retried} payouts moved to the 6:00 PM batch.${r.blocked ? ` ${r.blocked} need the worker to update their UPI ID first.` : ""}`,
            );
            setConfirmAll(false);
          }}
        >
          <p>
            They join the 6:00 PM batch. Payouts where the UPI name does not
            match are skipped until the worker updates their UPI ID.
          </p>
        </ActionDialog>
      )}
    </div>
  );
}
