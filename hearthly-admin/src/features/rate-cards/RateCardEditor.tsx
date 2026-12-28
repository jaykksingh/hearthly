"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { fieldClass } from "@/components/ui/FilterBar";
import { Pill } from "@/components/ui/Pill";
import { Switch } from "@/components/ui/Switch";
import { Tabs } from "@/components/ui/Tabs";
import { EmptyState } from "@/components/ui/EmptyState";
import { accessFor } from "@/lib/access";

import { formatDateTime, formatMoney } from "@/lib/format";
import { paiseToRupees, rupeesToPaise } from "@/lib/money";
import { AddServiceDialog } from "./AddServiceDialog";
import { categories as seedCategories, rateHistory, rateRows } from "./data";
import { HistoryPanel } from "./HistoryPanel";
import {
  applyDraft,
  clearDrafts,
  commissionOf,
  draftCount,
  makeDraft,
  publishDrafts,
  shownRate,
  validateRates,
} from "./logic";
import type {
  AdminCategory,
  AdminService,
  RateCardRow,
  RateHistoryItem,
} from "./types";
import { PricingSettingsCard } from "./PricingSettingsCard";
import { DiscardDialog, PublishDialog } from "./PublishDialogs";
import { SurgePanel } from "./SurgePanel";
import { useStaffUser } from "@/lib/useStaffUser";

const money = (paise: number) => formatMoney(paise / 100);

function RupeeInput({
  label,
  value,
  onChange,
  onCommit,
  invalid,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onCommit: () => void;
  invalid: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-1">
      <span aria-hidden className="text-text-muted">
        ₹
      </span>
      <input
        aria-label={label}
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onCommit}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        aria-invalid={invalid || undefined}
        className={`${fieldClass} w-24 text-right tabular-nums ${invalid ? "border-2 border-rose" : ""}`}
      />
    </span>
  );
}

function RateRow({
  row,
  onSaved,
}: {
  row: RateCardRow;
  onSaved: (id: string, d: NonNullable<RateCardRow["draft"]>) => void;
}) {
  const shown = shownRate(row);
  const [price, setPrice] = useState(
    shown ? paiseToRupees(shown.customer_price_paise) : "",
  );
  const [payout, setPayout] = useState(
    shown ? paiseToRupees(shown.worker_payout_paise) : "",
  );
  const [error, setError] = useState<string | null>(null);

  const commit = () => {
    const p = rupeesToPaise(price);
    const w = rupeesToPaise(payout);
    if (p === null || w === null) {
      setError("Enter amounts in rupees, with up to 2 decimals.");
      return;
    }
    const bad = validateRates(p, w);
    if (bad) {
      setError(bad);
      return;
    }
    if (
      shown &&
      p === shown.customer_price_paise &&
      w === shown.worker_payout_paise
    ) {
      setError(null);
      return;
    }
    setError(null);
    onSaved(row.service.id, makeDraft(row, p, w));
  };

  const p = rupeesToPaise(price);
  const w = rupeesToPaise(payout);
  const live =
    p !== null && w !== null && w <= p
      ? commissionOf(p, w)
      : shown
        ? { paise: shown.commission_paise, pct: shown.commission_pct }
        : null;
  const inputsInvalid = error !== null;

  return (
    <div
      className="flex flex-col gap-1"
      data-testid={`rate-${row.service.slug}`}
    >
      <div className="flex flex-wrap items-center gap-3">
        <RupeeInput
          label={`Customer price, ${row.service.name.en}`}
          value={price}
          onChange={setPrice}
          onCommit={commit}
          invalid={inputsInvalid}
        />
        <RupeeInput
          label={`Worker payout, ${row.service.name.en}`}
          value={payout}
          onChange={setPayout}
          onCommit={commit}
          invalid={inputsInvalid}
        />
        {live && (
          <span className="tabular-nums text-text-muted">
            {money(live.paise)} · {live.pct}%
          </span>
        )}
        {row.draft && <Pill tone="warning">Draft</Pill>}
        {row.scheduled && (
          <Pill tone="neutral">
            Scheduled {money(row.scheduled.customer_price_paise)} from{" "}
            {formatDateTime(row.scheduled.effective_from!)}
          </Pill>
        )}
      </div>
      {error && (
        <span
          role="alert"
          className="text-caption font-semibold text-rose-text"
        >
          {error}
        </span>
      )}
    </div>
  );
}

export function RateCardEditor() {
  const staffUser = useStaffUser();
  const [categories, setCategories] = useState<AdminCategory[]>(seedCategories);
  const [rowsByCat, setRowsByCat] =
    useState<Record<string, RateCardRow[]>>(rateRows);
  const [history, setHistory] = useState<RateHistoryItem[]>(rateHistory);
  const [catId, setCatId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"publish" | "discard" | "add" | null>(
    null,
  );
  const [notice, setNotice] = useState<string | null>(null);

  const activeCat = categories.find(
    (c) => c.id === (catId ?? categories[0]?.id),
  );
  const cid = activeCat?.id ?? null;
  const rows = (cid && rowsByCat[cid]) || [];
  const drafts = draftCount(rows);

  const setRows = (fn: (rs: RateCardRow[]) => RateCardRow[]) =>
    cid && setRowsByCat((all) => ({ ...all, [cid]: fn(all[cid] ?? []) }));

  const area = new Set(accessFor(staffUser.staff_role));
  const showPricing = area.has("settings") || area.has("rate-cards");

  const toggleActive = (row: RateCardRow, active: boolean) => {
    const patch = (s: AdminService) =>
      s.id === row.service.id ? { ...s, active } : s;
    setRows((rs) => rs.map((r) => ({ ...r, service: patch(r.service) })));
    setCategories((cs) =>
      cs.map((c) => ({ ...c, services: c.services.map(patch) })),
    );
  };

  const columns: Column<RateCardRow>[] = [
    {
      key: "service",
      header: "Service",
      cell: (r) => (
        <span className="flex flex-col">
          <span className="font-semibold">{r.service.name.en}</span>
          <span lang="hi" className="text-small text-text-muted">
            {r.service.name.hi}
          </span>
        </span>
      ),
    },
    { key: "unit", header: "Unit", cell: (r) => `per ${r.service.unit}` },
    {
      key: "rates",
      header: "Customer price · Worker payout · Commission",
      cell: (r) => (
        <RateRow
          key={`${r.service.id}:${r.draft?.id ?? r.current?.id ?? "none"}`}
          row={r}
          onSaved={(id, d) => setRows((rs) => applyDraft(rs, id, d))}
        />
      ),
    },
    {
      key: "active",
      header: "Active",
      cell: (r) => (
        <Switch
          label={`Active, ${r.service.name.en}`}
          checked={r.service.active}
          onChange={(a) => toggleActive(r, a)}
        />
      ),
    },
  ];

  if (!activeCat)
    return <EmptyState message="No categories in the catalog yet." />;

  return (
    <div className="flex flex-col gap-5">
      {notice && <Banner tone="success">{notice}</Banner>}
      <Tabs
        label="Category"
        value={activeCat.id}
        onChange={(id) => {
          setCatId(id);
          setNotice(null);
        }}
        items={categories.map((c) => ({
          id: c.id,
          label: c.name.en,
          count: c.services.length,
        }))}
      />
      <DataTable
        title={`${activeCat.name.en} rates`}
        actions={
          <Button variant="secondary" onClick={() => setDialog("add")}>
            <Plus size={16} aria-hidden /> Add service
          </Button>
        }
        columns={columns}
        rows={rows}
        getRowId={(r) => r.service.id}
        emptyMessage="No services in this category yet."
        emptyAction={
          <Button onClick={() => setDialog("add")}>Add service</Button>
        }
      />

      {drafts > 0 && (
        <div
          role="region"
          aria-label="Unpublished changes"
          className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-panel border border-line bg-marigold-soft px-4 py-3"
        >
          <span className="font-bold">
            {drafts} unpublished {drafts === 1 ? "change" : "changes"}
          </span>
          <span className="flex gap-2">
            <Button variant="secondary" onClick={() => setDialog("discard")}>
              Discard
            </Button>
            <Button onClick={() => setDialog("publish")}>
              Publish changes
            </Button>
          </span>
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[2fr_1fr]">
        <SurgePanel categories={categories} />
        {showPricing && <PricingSettingsCard />}
      </div>
      <HistoryPanel items={history} services={activeCat.services} />

      {dialog === "publish" && (
        <PublishDialog
          categoryName={activeCat.name.en}
          count={drafts}
          onClose={() => setDialog(null)}
          onDone={(effectiveIso, note) => {
            const out = publishDrafts(rows, effectiveIso, note, {
              id: "demo-user",
              full_name: staffUser.full_name,
            });
            setRows(() => out.rows);
            setHistory((h) => [...out.history, ...h]);
            setDialog(null);
            setNotice(
              `Published ${drafts} ${drafts === 1 ? "change" : "changes"} in ${activeCat.name.en}.`,
            );
          }}
        />
      )}
      {dialog === "discard" && (
        <DiscardDialog
          count={drafts}
          onClose={() => setDialog(null)}
          onDone={() => {
            setDialog(null);
            setRows(clearDrafts);
          }}
        />
      )}
      {dialog === "add" && (
        <AddServiceDialog
          categoryId={activeCat.id}
          existingSlugs={categories.flatMap((c) =>
            c.services.map((s) => s.slug),
          )}
          onClose={() => setDialog(null)}
          onCreated={(svc) => {
            setDialog(null);
            setCategories((cs) =>
              cs.map((c) =>
                c.id === svc.category_id
                  ? { ...c, services: [...c.services, svc] }
                  : c,
              ),
            );
            setRows((rs) => [
              ...rs,
              { service: svc, current: null, scheduled: null, draft: null },
            ]);
            setNotice(`Added ${svc.name.en}. Add a price and publish it.`);
          }}
        />
      )}
    </div>
  );
}
