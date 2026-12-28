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
import { Pill, SampleDataPill, type Tone } from "@/components/ui/Pill";
import { Tabs } from "@/components/ui/Tabs";
import {
  type WorkerDetail as Detail,
  type WorkerJob,
  type WorkerTier,
} from "./types";
import { formatDate, formatMoney, formatPhone, initials } from "@/lib/format";
import { EmptyState } from "@/components/ui/EmptyState";
import { WORKERS, workerDetail } from "./data";

import { canWriteWorkers, tradeLabel, workerStatusPill } from "./logic";
import { ConfirmDialog, Flash, labelClass } from "./shared";
import { useStaffUser } from "@/lib/useStaffUser";

type TabId =
  | "overview"
  | "jobs"
  | "earnings"
  | "documents"
  | "availability"
  | "ratings"
  | "notes";

const checkTone = (s: string): { tone: Tone; label: string } =>
  s === "passed"
    ? { tone: "success", label: "Passed" }
    : s === "failed"
      ? { tone: "danger", label: "Failed" }
      : s === "due"
        ? { tone: "neutral", label: "Renewal due" }
        : s === "pending"
          ? { tone: "warning", label: "Pending" }
          : { tone: "neutral", label: "Not started" };

const jobStatus = {
  on_the_way: { label: "On the way", tone: "warning" },
  paid: { label: "Paid", tone: "success" },
  rework: { label: "Rework", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "danger" },
} as const;

/** ADM-WRK-02/03: Worker 360 with suspend and change tier. */
export function WorkerDetail({ id }: { id: string }) {
  const w = WORKERS.find((x) => x.id === id);
  const d = w ? workerDetail(w) : null;
  return (
    <div className="flex flex-col gap-5">
      <Link
        href="/workers"
        className="text-caption text-text-muted hover:underline"
      >
        Workers / {d?.full_name ?? "Not found"}
      </Link>
      {d ? (
        <Body initial={d} />
      ) : (
        <Panel>
          <EmptyState
            message="This worker does not exist."
            action={
              <Link href="/workers" className="font-semibold underline">
                Back to workers
              </Link>
            }
          />
        </Panel>
      )}
    </div>
  );
}

function Body({ initial }: { initial: Detail }) {
  const staffUser = useStaffUser();
  const canWrite = canWriteWorkers(staffUser.staff_role);
  const [d, setD] = useState<Detail>(initial);
  const [tab, setTab] = useState<TabId>("overview");
  const [dialog, setDialog] = useState<"suspend" | "tier" | "message" | null>(
    null,
  );
  const [flash, setFlash] = useState<string | null>(null);
  const st = workerStatusPill[d.status];
  const joined = new Intl.DateTimeFormat("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(d.joined_at));
  const nextTier: WorkerTier = d.tier === "full" ? "helper" : "full";
  const done = (m: string) => {
    setDialog(null);
    setFlash(m);
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div
            role="img"
            aria-label="Worker initials"
            className="grid size-16 place-items-center rounded-full bg-indigo-soft text-screen-title font-bold"
          >
            {initials(d.full_name)}
          </div>
          <div className="flex flex-col">
            <h1 className="font-display text-page-title font-bold">
              {d.full_name}
            </h1>
            <span className="text-text-muted">
              {tradeLabel[d.trade]} · {formatPhone(d.phone)} ·{" "}
              {d.languages.join(", ")} · Joined {joined}
            </span>
          </div>
        </div>
        <SampleDataPill />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Pill tone={d.tier === "full" ? "success" : "neutral"}>
            {d.tier === "full" ? "Full tier" : "Helper tier"}
          </Pill>
          <span className="text-body-s">
            {d.rating ? `${d.rating} rating` : "New"} · {d.jobs_total} jobs
          </span>
          <Pill tone={st.tone}>{st.label}</Pill>
          {d.online && <Pill tone="success">Online now</Pill>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            disabled={!canWrite}
            onClick={() => setDialog("message")}
          >
            Message
          </Button>
          <Button
            variant="secondary"
            disabled={!canWrite || d.status === "suspended"}
            onClick={() => setDialog("tier")}
          >
            Change tier
          </Button>
          {d.status === "suspended" ? (
            <Button
              variant="secondary"
              disabled={!canWrite}
              onClick={() => {
                setD({ ...d, status: "active", suspended_reason: undefined });
                done("Worker reinstated.");
              }}
            >
              Reinstate
            </Button>
          ) : (
            <Button
              variant="destructive"
              disabled={!canWrite}
              onClick={() => setDialog("suspend")}
            >
              Suspend
            </Button>
          )}
        </div>
      </div>
      {!canWrite && (
        <Banner tone="neutral">
          Support can view this worker but not change tier or suspend.
        </Banner>
      )}
      {d.status === "suspended" && (
        <Banner tone="danger">Suspended. {d.suspended_reason}</Banner>
      )}
      <Flash message={flash} />

      <Tabs
        label="Worker sections"
        value={tab}
        onChange={(t) => setTab(t as TabId)}
        items={[
          { id: "overview", label: "Overview" },
          { id: "jobs", label: "Jobs" },
          { id: "earnings", label: "Earnings" },
          { id: "documents", label: "Documents" },
          { id: "availability", label: "Availability" },
          { id: "ratings", label: "Ratings" },
          { id: "notes", label: "Notes", count: d.notes.length },
        ]}
      />

      {tab === "overview" && <Overview d={d} onSeeAll={() => setTab("jobs")} />}
      {tab === "jobs" && <JobsTable jobs={d.jobs} total={d.jobs_total} />}
      {tab === "earnings" && <Earnings d={d} />}
      {tab === "documents" && <Documents d={d} />}
      {tab === "availability" && <Availability d={d} />}
      {tab === "ratings" && <Ratings d={d} />}
      {tab === "notes" && (
        <Notes
          d={d}
          canWrite={canWrite}
          onAdd={(n) => setD({ ...d, notes: [n, ...d.notes] })}
        />
      )}

      {dialog === "suspend" && (
        <ConfirmDialog
          title={`Suspend ${d.full_name}?`}
          confirmLabel="Suspend worker"
          destructive
          reasonLabel="Reason (kept in the audit log)"
          onClose={() => setDialog(null)}
          onDone={done}
          run={async (reason) => {
            setD({
              ...d,
              status: "suspended",
              online: false,
              suspended_reason: reason,
            });
            return `${d.full_name} is suspended.`;
          }}
        >
          <p>
            They stop receiving offers and open offers are withdrawn. Jobs
            already confirmed stay with ops to reassign.
          </p>
        </ConfirmDialog>
      )}
      {dialog === "tier" && (
        <ConfirmDialog
          title={`Move ${d.full_name} to ${nextTier === "full" ? "Full" : "Helper"} tier?`}
          confirmLabel="Change tier"
          reasonLabel="Reason (kept in the audit log)"
          onClose={() => setDialog(null)}
          onDone={done}
          run={async (reason) => {
            void reason;
            setD({ ...d, tier: nextTier });
            return `Tier changed to ${nextTier === "full" ? "Full" : "Helper"}.`;
          }}
        >
          <p>
            Currently {d.tier === "full" ? "Full" : "Helper"} tier. The worker
            is told in the Partner app.
          </p>
        </ConfirmDialog>
      )}
      {dialog === "message" && (
        <MessageDialog
          name={d.full_name}
          onClose={() => setDialog(null)}
          onDone={done}
        />
      )}
    </>
  );
}

function MessageDialog({
  name,
  onClose,
  onDone,
}: {
  name: string;
  onClose: () => void;
  onDone: (m: string) => void;
}) {
  const [text, setText] = useState("");
  return (
    <ConfirmDialog
      title={`Message ${name}`}
      confirmLabel="Send"
      onClose={onClose}
      onDone={onDone}
      run={async () => {
        if (!text.trim()) throw new Error("Write a message first.");

        return "Message sent.";
      }}
    >
      <label className={labelClass}>
        Message
        <textarea
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className={`${fieldClass} h-auto resize-none py-2 font-normal`}
        />
      </label>
    </ConfirmDialog>
  );
}

function Overview({ d, onSeeAll }: { d: Detail; onSeeAll: () => void }) {
  const k = d.kpis;
  const b = d.ratings.buckets;
  const max = Math.max(1, b.five, b.four, b.three, b.two_or_less);
  return (
    <div className="flex flex-col gap-4">
      <KpiRow>
        <KpiTile
          label="Jobs this month"
          value={k.jobs_month}
          footnote={`+${k.jobs_delta} vs last month`}
          tone="good"
        />
        <KpiTile
          label="Earnings"
          value={formatMoney(k.earnings_month)}
          footnote={`Includes ${formatMoney(k.tips_month)} in tips`}
        />
        <KpiTile
          label="On-time arrival"
          value={`${k.on_time_pct}%`}
          footnote="Within 10 minutes of slot"
        />
        <KpiTile
          label="Call-offs"
          value={k.calloffs}
          footnote={k.calloff_note}
        />
      </KpiRow>
      <div className="flex flex-wrap items-start gap-4">
        <Panel
          title="Verification checklist"
          className="min-w-80 flex-[1_1_420px]"
          bodyClassName="flex flex-col"
        >
          {d.checklist.map((c) => {
            const t = checkTone(c.status);
            return (
              <div
                key={c.label}
                className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5 text-body-s last:border-b-0"
              >
                <div className="flex flex-col">
                  <span>{c.label}</span>
                  <span className="text-small text-text-muted">{c.detail}</span>
                </div>
                <Pill tone={t.tone}>{t.label}</Pill>
              </div>
            );
          })}
        </Panel>
        <div className="flex min-w-72 flex-[1_1_320px] flex-col gap-4">
          <Panel
            title="Ratings snapshot"
            bodyClassName="flex flex-col gap-1.5 p-4 text-body-s"
          >
            <div className="flex items-baseline gap-2">
              <span className="font-display text-page-title font-bold">
                {d.rating ?? "New"}
              </span>
              <span className="text-text-muted">
                from {d.ratings.count} ratings
              </span>
            </div>
            {(
              [
                ["5", b.five],
                ["4", b.four],
                ["3", b.three],
                ["2 or less", b.two_or_less],
              ] as const
            ).map(([l, n]) => (
              <div key={l} className="flex items-center gap-2">
                <span className="w-16 text-small">{l}</span>
                <div className="h-2 flex-1 rounded-pill bg-indigo-soft">
                  <div
                    className="h-2 rounded-pill bg-marigold"
                    style={{ width: `${(n / max) * 100}%` }}
                  />
                </div>
                <span className="w-8 text-right text-small tabular-nums">
                  {n}
                </span>
              </div>
            ))}
          </Panel>
          <Panel
            title="Insurance"
            actions={
              <Pill tone={d.insurance.covered ? "success" : "warning"}>
                {d.insurance.covered ? "Covered" : "Not covered yet"}
              </Pill>
            }
            bodyClassName="p-4 text-body-s"
          >
            Accident cover on every booked job
            {d.insurance.valid_until
              ? `. Valid until ${formatDate(d.insurance.valid_until)}`
              : ""}
            . Policy {d.insurance.policy_ref} is paid by the platform.
          </Panel>
        </div>
      </div>
      <JobsTable
        jobs={d.jobs.slice(0, 5)}
        total={d.jobs_total}
        title="Recent jobs"
        action={
          <button
            type="button"
            className="text-caption font-semibold underline"
            onClick={onSeeAll}
          >
            See all {d.jobs_total}
          </button>
        }
      />
      {d.notes[0] && (
        <Panel title="Latest note" bodyClassName="p-4 text-body-s">
          {formatDate(d.notes[0].created_at)}, {d.notes[0].author}:{" "}
          {d.notes[0].body}
        </Panel>
      )}
    </div>
  );
}

function JobsTable({
  jobs,
  total,
  title = "Jobs",
  action,
}: {
  jobs: WorkerJob[];
  total: number;
  title?: string;
  action?: React.ReactNode;
}) {
  const cols: Column<WorkerJob>[] = [
    { key: "d", header: "Date", cell: (j) => formatDate(j.at) },
    { key: "j", header: "Job", cell: (j) => j.title },
    { key: "c", header: "Customer", cell: (j) => j.customer },
    { key: "p", header: "Paid to worker", cell: (j) => j.paid },
    {
      key: "r",
      header: "Rating",
      numeric: true,
      cell: (j) => j.rating ?? "N/A",
    },
    {
      key: "s",
      header: "Status",
      cell: (j) => (
        <Pill tone={jobStatus[j.status].tone}>{jobStatus[j.status].label}</Pill>
      ),
    },
  ];
  return (
    <DataTable
      title={title}
      actions={action}
      columns={cols}
      rows={jobs}
      getRowId={(j) => j.id}
      emptyMessage="No jobs yet."
      footer={
        <span className="text-caption text-text-muted">
          Showing {jobs.length} of {total} jobs
        </span>
      }
    />
  );
}

function Earnings({ d }: { d: Detail }) {
  const cols: Column<Detail["earnings"][number]>[] = [
    { key: "m", header: "Month", cell: (e) => e.month },
    { key: "j", header: "Jobs", numeric: true, cell: (e) => e.jobs },
    {
      key: "t",
      header: "Tips",
      numeric: true,
      cell: (e) => formatMoney(e.tips),
    },
    {
      key: "a",
      header: "Paid out",
      numeric: true,
      cell: (e) => formatMoney(e.amount),
    },
  ];
  return (
    <DataTable
      title="Earnings by month"
      columns={cols}
      rows={d.earnings}
      getRowId={(e) => e.month}
      emptyMessage="No earnings yet."
    />
  );
}

function Documents({ d }: { d: Detail }) {
  return (
    <Panel title="Documents" bodyClassName="flex flex-col">
      {d.documents.map((x) => {
        const t = checkTone(x.status);
        return (
          <div
            key={x.kind}
            className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5 text-body-s last:border-b-0"
          >
            <div className="flex flex-col">
              <span>{x.label}</span>
              <span className="text-small text-text-muted">{x.detail}</span>
            </div>
            <Pill tone={t.tone}>{t.label}</Pill>
          </div>
        );
      })}
    </Panel>
  );
}

function Availability({ d }: { d: Detail }) {
  const a = d.availability;
  return (
    <Panel
      title="Availability"
      bodyClassName="flex flex-col gap-3 p-4 text-body-s"
    >
      <span>
        {a.note} Works within {a.radius_km} km of {a.home_area}.
      </span>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(110px,1fr))] gap-2">
        {a.weekly.map((w) => (
          <div
            key={w.day}
            className="rounded-field border border-line px-3 py-2"
          >
            <div className="font-semibold">{w.day}</div>
            <div className="text-small text-text-muted">
              {w.from ? `${w.from} to ${w.to}` : "Day off"}
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function Ratings({ d }: { d: Detail }) {
  return (
    <Panel title="Ratings" bodyClassName="flex flex-col gap-2 p-4 text-body-s">
      <span>
        {d.rating
          ? `${d.rating} from ${d.ratings.count} ratings.`
          : "No ratings yet."}
      </span>
      {d.ratings.praise.length > 0 && (
        <span>Most common praise: {d.ratings.praise.join(", ")}.</span>
      )}
      <span className="text-text-muted">{d.ratings.rework_note}</span>
    </Panel>
  );
}

function Notes({
  d,
  canWrite,
  onAdd,
}: {
  d: Detail;
  canWrite: boolean;
  onAdd: (n: Detail["notes"][number]) => void;
}) {
  const [text, setText] = useState("");
  function save() {
    onAdd({
      id: `wn-${d.notes.length + 1}`,
      body: text.trim(),
      author: "You (ops)",
      created_at: DEMO_NOW_ISO,
    });
    setText("");
  }
  return (
    <Panel title="Notes" bodyClassName="flex flex-col gap-3 p-4">
      {d.notes.length === 0 && (
        <span className="text-body-s text-text-muted">No notes yet.</span>
      )}
      {d.notes.map((n) => (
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
      {canWrite && (
        <>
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
          <div>
            <Button disabled={!text.trim()} onClick={save}>
              Save note
            </Button>
          </div>
        </>
      )}
    </Panel>
  );
}
