"use client";

import Link from "next/link";
import { useState } from "react";
import { CircleCheck } from "lucide-react";
import { Banner } from "@/components/ui/Banner";
import { Button, buttonClass } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { CountUp } from "@/components/motion/CountUp";
import { KpiRow, KpiTile } from "@/components/ui/KpiTile";
import { Panel } from "@/components/ui/Panel";
import { Pill, SampleDataPill } from "@/components/ui/Pill";
import { DEMO_NOW } from "@/lib/demo-user";
import { iso } from "@/features/ops/demo";
import { formatDate, formatTime } from "@/lib/format";
import { getDashboard } from "./data";
import type { CategoryRow, NeedsActionItem, SosAlert } from "./types";
import { SosPanel } from "./SosPanel";
import {
  acknowledgeSos,
  assignText,
  canActOnOps,
  kpiTones,
  resolveSos,
  severityPill,
} from "./logic";
import { useStaffUser } from "@/lib/useStaffUser";

const categoryColumns: Column<CategoryRow>[] = [
  { key: "name", header: "Category", cell: (r) => r.name },
  { key: "booked", header: "Booked", numeric: true, cell: (r) => r.booked },
  { key: "filled", header: "Filled", numeric: true, cell: (r) => r.filled },
  {
    key: "med",
    header: "Median assign",
    numeric: true,
    cell: (r) => assignText(r.median_assign_min),
  },
  { key: "ns", header: "No-shows", numeric: true, cell: (r) => r.no_shows },
];

/** ADM-OPS-01..05 and PAR-SAF-03. */
export function OpsDashboard() {
  const staffUser = useStaffUser();
  const canAct = canActOnOps(staffUser.staff_role);
  const d = useState(getDashboard)[0];
  const [sos, setSos] = useState<SosAlert[]>(d.sos);
  const [households, setHouseholds] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const k = d.kpis;
  const tones = kpiTones(k);

  return (
    <div className="flex flex-col gap-5">
      <div className="-mt-3 flex flex-wrap items-center justify-between gap-3">
        <span className="text-text-muted">
          {formatDate(DEMO_NOW)} · updated {formatTime(DEMO_NOW)}
        </span>
        <div className="flex items-center gap-2">
          <SampleDataPill />
        </div>
      </div>

      {notice && <Banner tone="success">{notice}</Banner>}
      <SosPanel
        alerts={sos}
        canAct={canAct}
        onAcknowledge={(id) => {
          setSos((l) =>
            acknowledgeSos(
              l,
              id,
              `${staffUser.full_name} (ops)`,
              iso(DEMO_NOW),
            ),
          );
          setNotice(
            "SOS acknowledged. The partner was told help is on the way.",
          );
        }}
        onResolve={(id, note) => {
          setSos((l) => resolveSos(l, id, note));
          setNotice("SOS resolved and logged.");
        }}
      />
      {sos.every((a) => a.status === "resolved") && (
        <Banner tone="neutral">No active SOS alerts.</Banner>
      )}

      <KpiRow>
        <KpiTile
          label="Fill rate today"
          value={
            <CountUp
              value={k.fill_rate_pct}
              format={(n) => `${Math.round(n)}%`}
            />
          }
          tone={tones.fill}
          footnote={`Target above ${k.fill_target_pct}%`}
        />
        <KpiTile
          label="Median time to assign"
          value={
            <CountUp
              value={k.median_assign_min}
              format={(n) => `${Math.round(n)} min`}
              delayS={0.05}
            />
          }
          tone={tones.assign}
          footnote={`Target under ${k.assign_target_min} min`}
        />
        <KpiTile
          label="No-shows today"
          value={<CountUp value={k.no_shows} delayS={0.1} />}
          tone={tones.noShows}
          footnote={`${k.no_shows_covered} covered, ${k.no_shows_searching} searching`}
        />
        <KpiTile
          label="Workers online"
          value={<CountUp value={k.workers_online} delayS={0.15} />}
          footnote={`of ${k.workers_verified} verified`}
        />
        <KpiTile
          label="Bookings today"
          value={<CountUp value={k.bookings_today} delayS={0.2} />}
          footnote={`${k.bookings_filled} filled`}
        />
      </KpiRow>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Panel title="Needs action">
          {d.needs_action.length === 0 ? (
            <EmptyState
              icon={CircleCheck}
              message="Nothing needs action right now."
            />
          ) : (
            <ul>
              {d.needs_action.map((n) => (
                <NeedsRow key={n.id} item={n} canAct={canAct} />
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Live coverage">
          <div className="flex flex-col gap-3 p-4">
            <ul className="grid grid-cols-2 gap-2.5 xl:grid-cols-3">
              {d.coverage.map((s) => (
                <li
                  key={s.society_id}
                  className={`flex flex-col gap-1 rounded-button border p-2.5 ${s.unfilled > 0 ? "border-rose bg-rose-soft" : "border-line bg-page"}`}
                >
                  <span className="text-body-s font-bold leading-tight">
                    {s.name}
                  </span>
                  <span className="text-eyebrow text-text-muted">{s.area}</span>
                  <span className="flex flex-col text-small tabular-nums">
                    <span>
                      <Dot c="bg-leaf" /> {s.workers_free} free
                    </span>
                    <span>
                      <Dot c="bg-marigold" /> {s.jobs_in_progress} in progress
                    </span>
                    <span>
                      <Dot c="bg-rose" /> {s.unfilled} unfilled
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-4 text-small text-text-muted">
              <span>
                <Dot c="bg-leaf" /> Worker free
              </span>
              <span>
                <Dot c="bg-marigold" /> Job in progress
              </span>
              <span>
                <Dot c="bg-rose" /> Unfilled
              </span>
            </div>
          </div>
        </Panel>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <DataTable
          title="Today by category"
          columns={categoryColumns}
          rows={d.categories}
          getRowId={(r) => r.slug}
          emptyMessage="No bookings yet today."
        />
        <Panel bodyClassName="flex flex-col gap-2 p-4">
          <span className="text-eyebrow font-bold tracking-[0.08em] text-marigold-text uppercase">
            Off-app risk
          </span>
          <h2 className="font-display text-section-title font-bold">
            {d.off_app.count === 0
              ? "No repeat customers have gone quiet"
              : `${d.off_app.count} repeat customers have gone quiet`}
          </h2>
          <p className="text-text-muted">
            Booked 3 or more times, then nothing for 14+ days. Most had the same
            worker every time.
          </p>
          {d.off_app.count > 0 && (
            <Button className="self-start" onClick={() => setHouseholds(true)}>
              See households
            </Button>
          )}
        </Panel>
      </div>

      {households && (
        <Dialog
          title="Households gone quiet"
          onClose={() => setHouseholds(false)}
        >
          <ul className="flex max-h-96 flex-col divide-y divide-line overflow-y-auto text-body-s">
            {d.off_app.households.map((h) => (
              <li key={h.customer_id} className="flex flex-col py-2">
                <span className="font-semibold">
                  {h.name} · {h.society}
                </span>
                <span className="text-text-muted">
                  {h.bookings} bookings · last {formatDate(h.last_booking_at)} ·{" "}
                  {h.days_quiet} days quiet
                  {h.usual_worker && ` · usual worker ${h.usual_worker}`}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex justify-end">
            <Button variant="secondary" onClick={() => setHouseholds(false)}>
              Close
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

function Dot({ c }: { c: string }) {
  return (
    <span
      aria-hidden
      className={`mr-1 inline-block size-2 rounded-full ${c}`}
    />
  );
}

function NeedsRow({
  item,
  canAct,
}: {
  item: NeedsActionItem;
  canAct: boolean;
}) {
  const sev = severityPill[item.severity];
  let action: React.ReactNode = null;
  if (item.kind === "no_show")
    action = canAct ? (
      <Link href="/dispatch" className={buttonClass("primary")}>
        Assign manually
      </Link>
    ) : (
      <Link href="/dispatch" className={buttonClass("secondary")}>
        Open dispatch
      </Link>
    );
  else if (item.kind === "worker_late")
    action = item.worker_phone ? (
      <a href={`tel:${item.worker_phone}`} className={buttonClass("secondary")}>
        Call worker
      </a>
    ) : null;
  else if (item.kind === "bill_disputed")
    action = (
      <Link href="/disputes" className={buttonClass("secondary")}>
        Review bill
      </Link>
    );
  else
    action = (
      <Link href="/verification" className="font-semibold text-marigold-text">
        Open queue
      </Link>
    );
  return (
    <li className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3 first:border-t-0">
      <Pill tone={sev.tone}>{sev.label}</Pill>
      <div className="flex min-w-48 flex-1 flex-col leading-snug">
        <span className="font-semibold">{item.title}</span>
        <span className="text-body-s text-text-muted">{item.detail}</span>
      </div>
      {action}
    </li>
  );
}
