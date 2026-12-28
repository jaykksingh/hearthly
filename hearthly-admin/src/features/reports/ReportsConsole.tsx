"use client";

import { BarChart3 } from "lucide-react";
import { useMemo, useState } from "react";
import { Banner } from "@/components/ui/Banner";
import Link from "next/link";
import { Button, buttonClass } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { FilterBar, FilterField, fieldClass } from "@/components/ui/FilterBar";
import { KpiRow, KpiTile } from "@/components/ui/KpiTile";
import { Panel } from "@/components/ui/Panel";
import { Pill } from "@/components/ui/Pill";
import { Tabs } from "@/components/ui/Tabs";
import { EmptyState } from "@/components/ui/EmptyState";
import { buildReport } from "./data";
import type { QuietCustomer, ReportCategory, ReportWeek } from "./types";
import { formatDate, formatMoney } from "@/lib/format";
import { downloadCsv } from "@/features/control/csv";
import { BarChart } from "./BarChart";
import {
  assignTone,
  compactRupees,
  fillTone,
  last30Days,
  noShowTone,
  reportCsv,
  reportFilename,
  TARGETS,
  validateRange,
  type ReportTab,
} from "./logic";

const rupees = (p: number) => formatMoney(Math.round(p / 100));
const weekLabel = (ymd: string) =>
  formatDate(`${ymd}T00:00:00+05:30`).replace(/^\w+, /, "");

/** ADM-RPT-01/02: reports with a date range, charts, tables and CSV export. */
export function ReportsConsole() {
  const [draft, setDraft] = useState(() => last30Days());
  const [range, setRange] = useState(draft);
  const [tab, setTab] = useState<ReportTab>("quality");
  const rangeError = validateRange(draft);
  const data = useMemo(() => buildReport(range.from, range.to), [range]);

  const apply = () => {
    if (!rangeError) setRange(draft);
  };
  const quick = () => {
    const r = last30Days();
    setDraft(r);
    setRange(r);
  };

  const catCols: Column<ReportCategory>[] =
    tab === "quality"
      ? [
          { key: "c", header: "Category", cell: (c) => c.label },
          {
            key: "b",
            header: "Bookings",
            numeric: true,
            cell: (c) => c.bookings.toLocaleString("en-IN"),
          },
          {
            key: "f",
            header: "Fill rate",
            numeric: true,
            cell: (c) => `${c.fill_rate_pct}%`,
          },
          {
            key: "m",
            header: "Median assign",
            numeric: true,
            cell: (c) => c.median_assign,
          },
          {
            key: "r",
            header: "Repeat, 30 days",
            numeric: true,
            cell: (c) => `${c.repeat_rate_pct}%`,
          },
          {
            key: "n",
            header: "No-show",
            numeric: true,
            cell: (c) => `${c.no_show_pct}%`,
          },
        ]
      : [
          { key: "c", header: "Category", cell: (c) => c.label },
          {
            key: "b",
            header: "Bookings",
            numeric: true,
            cell: (c) => c.bookings.toLocaleString("en-IN"),
          },
          {
            key: "g",
            header: "GMV",
            numeric: true,
            cell: (c) => rupees(c.gmv_paise),
          },
          {
            key: "m",
            header: "Commission",
            numeric: true,
            cell: (c) => rupees(c.commission_paise),
          },
        ];

  const weekCols: Column<ReportWeek>[] = [
    { key: "w", header: "Week starting", cell: (w) => weekLabel(w.week_start) },
    {
      key: "b",
      header: "Bookings",
      numeric: true,
      cell: (w) => w.bookings.toLocaleString("en-IN"),
    },
    {
      key: "g",
      header: "GMV",
      numeric: true,
      cell: (w) => rupees(w.gmv_paise),
    },
    {
      key: "c",
      header: "Commission",
      numeric: true,
      cell: (w) => rupees(w.commission_paise),
    },
    {
      key: "p",
      header: "Payouts",
      numeric: true,
      cell: (w) => rupees(w.payouts_paise),
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <FilterBar aria-label="Date range">
        <FilterField label="From" htmlFor="rpt-from">
          <input
            id="rpt-from"
            type="date"
            value={draft.from}
            max={draft.to || undefined}
            onChange={(e) => setDraft({ ...draft, from: e.target.value })}
            className={fieldClass}
          />
        </FilterField>
        <FilterField label="To" htmlFor="rpt-to">
          <input
            id="rpt-to"
            type="date"
            value={draft.to}
            min={draft.from || undefined}
            onChange={(e) => setDraft({ ...draft, to: e.target.value })}
            className={fieldClass}
          />
        </FilterField>
        <Button onClick={apply} disabled={!!rangeError}>
          Apply
        </Button>
        <Button variant="secondary" onClick={quick}>
          Last 30 days
        </Button>
        <Button
          variant="secondary"
          onClick={() =>
            data &&
            downloadCsv(reportFilename(data.range, tab), reportCsv(data, tab))
          }
        >
          Export as CSV
        </Button>
      </FilterBar>
      {rangeError && <Banner tone="danger">{rangeError}</Banner>}

      <Tabs
        label="Report"
        value={tab}
        onChange={(t) => setTab(t as ReportTab)}
        items={[
          { id: "quality", label: "Service quality" },
          { id: "financial", label: "Money" },
        ]}
      />

      {data.weekly.length === 0 ? (
        <Panel>
          <EmptyState
            icon={BarChart3}
            message="No bookings in this date range."
          />
        </Panel>
      ) : tab === "quality" ? (
        <>
          <KpiRow>
            <KpiTile
              label="Fill rate"
              value={`${data.kpis.fill_rate_pct}%`}
              footnote={`Target above ${TARGETS.fill}%`}
              tone={fillTone(data.kpis.fill_rate_pct)}
            />
            <KpiTile
              label="Median time to assign"
              value={`${data.kpis.median_assign_minutes} min`}
              footnote={`Target under ${TARGETS.assignMinutes} min`}
              tone={assignTone(data.kpis.median_assign_minutes)}
            />
            <KpiTile
              label="Repeat rate, 30 days"
              value={`${data.kpis.repeat_rate_pct}%`}
              footnote="Customers who booked again"
            />
            <KpiTile
              label="No-show rate"
              value={`${data.kpis.no_show_rate_pct}%`}
              footnote={`Target below ${TARGETS.noShow}%`}
              tone={noShowTone(data.kpis.no_show_rate_pct)}
            />
          </KpiRow>
          <Panel
            title="Weekly fill rate"
            bodyClassName="flex flex-col gap-2 p-4"
          >
            <BarChart
              data={data.weekly.map((w) => ({
                label: weekLabel(w.week_start),
                value: w.fill_rate_pct,
                display: `${w.fill_rate_pct}%`,
              }))}
              ariaLabel={`Bar chart of weekly fill rate, ${data.weekly.length} weeks`}
              xLabel="Week starting (Mon)"
              max={100}
              target={TARGETS.fill}
              targetLabel={`Target ${TARGETS.fill}%`}
              tickLabel={(v) => `${v}%`}
            />
            <span className="text-caption text-text-muted">
              Bookings filled out of bookings made, per week. Bars start at 0%.
            </span>
          </Panel>
          <div className="flex flex-wrap items-start gap-4">
            <DataTable
              className="min-w-0 flex-[2_1_32rem]"
              title="By category"
              columns={catCols}
              rows={data.categories}
              getRowId={(c) => c.category}
            />
            <Quiet items={data.quiet_customers} />
          </div>
        </>
      ) : (
        <>
          <KpiRow>
            <KpiTile
              label="Bookings"
              value={data.kpis.bookings.toLocaleString("en-IN")}
            />
            <KpiTile label="GMV" value={rupees(data.kpis.gmv_paise)} />
            <KpiTile
              label="Commission"
              value={rupees(data.kpis.commission_paise)}
            />
            <KpiTile
              label="Worker payouts"
              value={rupees(data.kpis.payouts_paise)}
            />
          </KpiRow>
          <Panel title="Weekly GMV" bodyClassName="flex flex-col gap-2 p-4">
            <BarChart
              data={data.weekly.map((w) => ({
                label: weekLabel(w.week_start),
                value: w.gmv_paise,
                display: compactRupees(w.gmv_paise),
              }))}
              ariaLabel={`Bar chart of weekly GMV, ${data.weekly.length} weeks`}
              xLabel="Week starting (Mon)"
              tickLabel={compactRupees}
            />
            <span className="text-caption text-text-muted">
              Gross merchandise value per week. Bars start at ₹0.
            </span>
          </Panel>
          <DataTable
            title="By week"
            columns={weekCols}
            rows={data.weekly}
            getRowId={(w) => w.week_start}
          />
          <DataTable
            title="By category"
            columns={catCols}
            rows={data.categories}
            getRowId={(c) => c.category}
          />
        </>
      )}
    </div>
  );
}

function Quiet({ items }: { items: QuietCustomer[] }) {
  return (
    <Panel
      title="Repeat customers gone quiet"
      className="min-w-0 flex-[1_1_20rem]"
      bodyClassName="flex flex-col gap-3 p-4"
    >
      <span className="text-caption text-text-muted">
        Booked 3 or more times, nothing in 21 days. They may be booking the
        worker directly, off the app.
      </span>
      {items.map((c) => (
        <div
          key={c.customer_id}
          className="flex items-center justify-between gap-3"
        >
          <div className="flex flex-col">
            <span className="font-semibold">
              {c.name} · {c.category}
            </span>
            <span className="text-caption text-text-muted">
              Last booked {formatDate(c.last_booked_at).replace(/^\w+, /, "")} ·{" "}
              {c.bookings} bookings
            </span>
          </div>
          {c.risk === "low" ? (
            <Link href="/broadcast" className={buttonClass("secondary")}>
              Send offer
            </Link>
          ) : (
            <Pill tone={c.risk === "high" ? "danger" : "warning"}>
              {c.risk === "high" ? "High risk" : "Watch"}
            </Pill>
          )}
        </div>
      ))}
    </Panel>
  );
}
