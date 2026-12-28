"use client";

import Link from "next/link";
import { useState } from "react";

import { WORKERS } from "./data";
import { PageHeader } from "@/components/PageHeader";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { FilterBar, SearchField, SelectField } from "@/components/ui/FilterBar";
import { KpiRow, KpiTile } from "@/components/ui/KpiTile";
import { Pill, SampleDataPill } from "@/components/ui/Pill";
import { Tabs } from "@/components/ui/Tabs";
import type {
  Trade,
  WorkerListItem,
  WorkerQuery,
  WorkerTab,
  WorkerTier,
} from "./types";
import { formatDateTime, maskPhone } from "@/lib/format";
import {
  canWriteWorkers,
  filterWorkers,
  paginate,
  tabOf,
  workerCounts,
  type WorkerRow,
  pageCount,
  rangeText,
  toCsv,
  tradeLabel,
  tradeOptions,
  upiPill,
  workerStatusPill,
} from "./logic";
import { ConfirmDialog, Flash, Pager, labelClass } from "./shared";
import { fieldClass } from "@/components/ui/FilterBar";
import { useStaffUser } from "@/lib/useStaffUser";

const PAGE_SIZE = 9;

type Bulk = "message" | "change_tier" | "camp_invite" | "suspend" | null;

/** ADM-WRK-01: workers directory with tabs, filters and bulk actions. */
export function WorkersList() {
  const staffUser = useStaffUser();
  const canWrite = canWriteWorkers(staffUser.staff_role);
  const [all, setAll] = useState<WorkerRow[]>(WORKERS);
  const [tab, setTab] = useState<WorkerTab>("active");
  const [q, setQ] = useState("");
  const [trade, setTrade] = useState<Trade | "">("");
  const [tier, setTier] = useState<WorkerTier | "">("");
  const [radius, setRadius] = useState<number | "">("");
  const [language, setLanguage] = useState<WorkerQuery["language"]>("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [bulk, setBulk] = useState<Bulk>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const base = filterWorkers(all, {
    q,
    trade,
    tier,
    radius,
    language: language ?? "",
  });
  const counts = workerCounts(base);
  const inTab = base.filter((w) => tabOf(w).includes(tab));
  const rows = paginate(inTab, page, PAGE_SIZE);
  const filtered = Boolean(q || trade || tier || radius || language);

  const change =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setPage(1);
      setSelected([]);
    };
  const clear = () => {
    setQ("");
    setTrade("");
    setTier("");
    setRadius("");
    setLanguage("");
    setPage(1);
    setSelected([]);
  };
  const allOnPage =
    rows.length > 0 && rows.every((r) => selected.includes(r.id));

  function exportCsv() {
    const csv = toCsv([
      ["Name", "Trade", "Tier", "Rating", "Jobs", "Status"],
      ...rows.map((w) => [
        w.full_name,
        tradeLabel[w.trade],
        w.tier,
        w.rating,
        w.jobs,
        workerStatusPill[w.status].label,
      ]),
    ]);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "workers.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const columns: Column<WorkerListItem>[] = [
    ...(canWrite
      ? [
          {
            key: "sel",
            header: "",
            cell: (w: WorkerListItem) => (
              <input
                type="checkbox"
                aria-label={`Select ${w.full_name}`}
                checked={selected.includes(w.id)}
                onChange={(e) =>
                  setSelected((s) =>
                    e.target.checked
                      ? [...s, w.id]
                      : s.filter((x) => x !== w.id),
                  )
                }
              />
            ),
          },
        ]
      : []),
    {
      key: "name",
      header: "Name",
      cell: (w) => (
        <div className="flex flex-col">
          <Link
            href={`/workers/${w.id}`}
            className="font-semibold hover:underline"
          >
            {w.full_name}
          </Link>
          <span className="text-small text-text-muted">
            {maskPhone(w.phone)}
          </span>
        </div>
      ),
    },
    { key: "trade", header: "Trade", cell: (w) => tradeLabel[w.trade] },
    {
      key: "tier",
      header: "Tier",
      cell: (w) => (
        <Pill tone={w.tier === "full" ? "success" : "neutral"}>
          {w.tier === "full" ? "Full" : "Helper"}
        </Pill>
      ),
    },
    {
      key: "rating",
      header: "Rating",
      numeric: true,
      cell: (w) => w.rating ?? "New",
    },
    { key: "jobs", header: "Jobs", numeric: true, cell: (w) => w.jobs },
    {
      key: "last",
      header: "Last active",
      cell: (w) =>
        w.online ? (
          <span className="font-semibold text-leaf-text">Online now</span>
        ) : (
          formatDateTime(w.last_active_at)
        ),
    },
    {
      key: "police",
      header: "Police verification",
      cell: (w) => (
        <Pill
          tone={
            w.police_status === "passed"
              ? "success"
              : w.police_status === "failed"
                ? "danger"
                : "warning"
          }
        >
          {w.police_status === "passed"
            ? "Passed"
            : w.police_status === "failed"
              ? "Failed"
              : "Pending"}
        </Pill>
      ),
    },
    {
      key: "upi",
      header: "UPI payout",
      cell: (w) => (
        <Pill tone={upiPill[w.upi_status].tone}>
          {upiPill[w.upi_status].label}
        </Pill>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (w) => (
        <Pill tone={workerStatusPill[w.status].tone}>
          {workerStatusPill[w.status].label}
        </Pill>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Workers"
        subtitle="Everyone who can take jobs in Greater Noida West."
        actions={
          <div className="flex items-center gap-2.5">
            <SampleDataPill />
            <Button
              variant="secondary"
              onClick={exportCsv}
              disabled={rows.length === 0}
            >
              Export list
            </Button>
          </div>
        }
      />
      <Flash message={flash} />
      <div className="flex flex-col gap-5">
        <KpiRow>
          <KpiTile label="Active" value={counts.active} />
          <KpiTile label="Online now" value={counts.online} />
          <KpiTile
            label="Waiting verification"
            value={counts.waiting}
            tone="watch"
          />
          <KpiTile label="Suspended" value={counts.suspended} tone="bad" />
        </KpiRow>
        <Tabs
          label="Worker status"
          value={tab}
          onChange={(t) => {
            setTab(t as WorkerTab);
            setPage(1);
            setSelected([]);
          }}
          items={[
            { id: "active", label: "Active", count: counts.active },
            { id: "online", label: "Online now", count: counts.online },
            {
              id: "waiting",
              label: "Waiting verification",
              count: counts.waiting,
            },
            { id: "suspended", label: "Suspended", count: counts.suspended },
          ]}
        />
        <FilterBar aria-label="Worker filters">
          <SearchField
            id="wk-search"
            value={q}
            onChange={change(setQ)}
            placeholder="Name or phone"
          />
          <SelectField
            label="Trade"
            id="wk-trade"
            value={trade}
            onChange={change(setTrade as (v: string) => void)}
            options={[{ value: "", label: "All trades" }, ...tradeOptions]}
          />
          <SelectField
            label="Tier"
            id="wk-tier"
            value={tier}
            onChange={change(setTier as (v: string) => void)}
            options={[
              { value: "", label: "All tiers" },
              { value: "full", label: "Full" },
              { value: "helper", label: "Helper" },
            ]}
          />
          <SelectField
            label="Society radius"
            id="wk-radius"
            value={String(radius)}
            onChange={(v) => change(setRadius)(v ? Number(v) : "")}
            options={[
              { value: "", label: "Anywhere" },
              { value: "3", label: "Within 3 km" },
              { value: "5", label: "Within 5 km" },
            ]}
          />
          <SelectField
            label="Language"
            id="wk-lang"
            value={language ?? ""}
            onChange={change(setLanguage as (v: string) => void)}
            options={[
              { value: "", label: "Any" },
              { value: "hi", label: "Hindi" },
              { value: "en", label: "English" },
            ]}
          />
          <Button variant="secondary" onClick={clear} disabled={!filtered}>
            Clear filters
          </Button>
        </FilterBar>

        {selected.length > 0 && canWrite && (
          <div
            role="toolbar"
            aria-label="Bulk actions"
            className="flex flex-wrap items-center gap-2.5 rounded-panel border border-line bg-marigold-soft px-4 py-2.5"
          >
            <span className="mr-2 text-body-s font-semibold">
              {selected.length} worker{selected.length === 1 ? "" : "s"}{" "}
              selected
            </span>
            <Button variant="secondary" onClick={() => setBulk("message")}>
              Send message
            </Button>
            <Button variant="secondary" onClick={() => setBulk("change_tier")}>
              Change tier
            </Button>
            <Button variant="secondary" onClick={() => setBulk("camp_invite")}>
              Invite to field camp
            </Button>
            <Button variant="destructive" onClick={() => setBulk("suspend")}>
              Suspend
            </Button>
            <button
              type="button"
              className="text-caption underline"
              onClick={() => setSelected([])}
            >
              Clear selection
            </button>
          </div>
        )}
        {!canWrite && (
          <Banner tone="neutral">
            Support can view workers but not change them.
          </Banner>
        )}

        <DataTable
          columns={columns}
          rows={rows}
          getRowId={(w) => w.id}
          emptyMessage={
            filtered
              ? "No workers match these filters."
              : "No workers in this tab yet."
          }
          emptyAction={
            filtered ? (
              <Button variant="secondary" onClick={clear}>
                Clear filters
              </Button>
            ) : undefined
          }
          title={
            canWrite && rows.length > 0 ? (
              <label className="flex items-center gap-2 text-body-s font-semibold">
                <input
                  type="checkbox"
                  checked={allOnPage}
                  onChange={(e) =>
                    setSelected(e.target.checked ? rows.map((r) => r.id) : [])
                  }
                />
                Select all on this page
              </label>
            ) : undefined
          }
          footer={
            <Pager
              page={page}
              pages={pageCount(inTab.length, PAGE_SIZE)}
              onPage={setPage}
              text={rangeText(page, PAGE_SIZE, inTab.length, "workers")}
            />
          }
        />
      </div>

      {bulk && (
        <BulkDialog
          action={bulk}
          ids={selected}
          onClose={() => setBulk(null)}
          apply={(fn) =>
            setAll((ws) => ws.map((w) => (selected.includes(w.id) ? fn(w) : w)))
          }
          onDone={(m) => {
            setBulk(null);
            setSelected([]);
            setFlash(m);
          }}
        />
      )}
    </>
  );
}

function BulkDialog({
  action,
  ids,
  apply,
  onClose,
  onDone,
}: {
  apply: (fn: (w: WorkerRow) => WorkerRow) => void;
  action: Exclude<Bulk, null>;
  ids: string[];
  onClose: () => void;
  onDone: (m: string) => void;
}) {
  const [tier, setTier] = useState<WorkerTier>("full");
  const [message, setMessage] = useState("");
  const n = `${ids.length} worker${ids.length === 1 ? "" : "s"}`;
  const titles = {
    message: `Message ${n}`,
    change_tier: `Change tier for ${n}`,
    camp_invite: `Invite ${n} to the next field camp`,
    suspend: `Suspend ${n}?`,
  };
  const needsReason = action === "suspend" || action === "change_tier";
  return (
    <ConfirmDialog
      title={titles[action]}
      confirmLabel={
        {
          message: "Send",
          change_tier: "Change tier",
          camp_invite: "Send invite",
          suspend: "Suspend",
        }[action]
      }
      destructive={action === "suspend"}
      reasonLabel={needsReason ? "Reason (kept in the audit log)" : undefined}
      onClose={onClose}
      onDone={onDone}
      run={async () => {
        if (action === "message" && !message.trim())
          throw new Error("Write a message first.");
        if (action === "suspend")
          apply((w) => ({ ...w, status: "suspended", online: false }));
        if (action === "change_tier") apply((w) => ({ ...w, tier }));
        return {
          message: `Message sent to ${n}.`,
          camp_invite: `Invite sent to ${n}.`,
          change_tier: `${n} moved to ${tier === "full" ? "Full" : "Helper"} tier.`,
          suspend: `${n} suspended.`,
        }[action];
      }}
    >
      {action === "suspend" && (
        <p>
          Suspended workers stop receiving offers and are removed from open
          offers. You can reinstate them later.
        </p>
      )}
      {action === "change_tier" && (
        <label className={labelClass}>
          New tier
          <select
            value={tier}
            onChange={(e) => setTier(e.target.value as WorkerTier)}
            className={fieldClass}
          >
            <option value="full">Full</option>
            <option value="helper">Helper</option>
          </select>
        </label>
      )}
      {action === "message" && (
        <label className={labelClass}>
          Message
          <textarea
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className={`${fieldClass} h-auto resize-none py-2 font-normal`}
          />
        </label>
      )}
      {action === "camp_invite" && (
        <p>
          Workers get a push and SMS with the next camp date and a link to pick
          a slot.
        </p>
      )}
    </ConfirmDialog>
  );
}
