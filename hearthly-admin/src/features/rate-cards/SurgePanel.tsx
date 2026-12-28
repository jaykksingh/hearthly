"use client";

import { DEMO_NOW } from "@/lib/demo-user";
import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Dialog } from "@/components/ui/Dialog";
import { TextField } from "@/components/ui/TextField";
import { Switch } from "@/components/ui/Switch";
import { formatDateTime } from "@/lib/format";
import { surgeRules } from "./data";
import { SelectInput } from "./fields";
import { istInputToIso, toIstInput, validateSurge } from "./logic";
import type { AdminCategory, SurgeRule } from "./types";

/** ADM-RTC-03. The pct applies to both the customer price and the worker payout. */
export function SurgePanel({ categories }: { categories: AdminCategory[] }) {
  const [rules, setRules] = useState<SurgeRule[]>(surgeRules);
  const [editing, setEditing] = useState<SurgeRule | "new" | null>(null);

  const services = categories.flatMap((c) => c.services);
  const target = (r: SurgeRule) =>
    r.scope === "category"
      ? `Category: ${categories.find((c) => c.id === r.category_id)?.name.en ?? "Unknown"}`
      : `Service: ${services.find((s) => s.id === r.service_id)?.name.en ?? "Unknown"}`;

  const toggle = (r: SurgeRule, active: boolean) =>
    setRules((rs) => rs.map((x) => (x.id === r.id ? { ...x, active } : x)));

  const columns: Column<SurgeRule>[] = [
    {
      key: "label",
      header: "Label",
      cell: (r) => (
        <span className="flex flex-col">
          <span className="font-semibold">{r.label.en}</span>
          <span lang="hi" className="text-small text-text-muted">
            {r.label.hi}
          </span>
        </span>
      ),
    },
    { key: "scope", header: "Applies to", cell: target },
    { key: "pct", header: "Surge", numeric: true, cell: (r) => `+${r.pct}%` },
    {
      key: "win",
      header: "Window (IST)",
      cell: (r) =>
        `${formatDateTime(r.starts_at)} to ${formatDateTime(r.ends_at)}`,
    },
    {
      key: "active",
      header: "Active",
      cell: (r) => (
        <Switch
          label={`Active, ${r.label.en}`}
          checked={r.active}
          onChange={(a) => toggle(r, a)}
        />
      ),
    },
    {
      key: "edit",
      header: "",
      cell: (r) => (
        <Button variant="secondary" onClick={() => setEditing(r)}>
          Edit
        </Button>
      ),
    },
  ];

  return (
    <>
      <div className="flex min-w-0 flex-col gap-3">
        <DataTable
          title="Festival surge"
          actions={
            <Button variant="secondary" onClick={() => setEditing("new")}>
              <Plus size={16} aria-hidden /> Add surge
            </Button>
          }
          columns={columns}
          rows={rules}
          getRowId={(r) => r.id}
          emptyMessage="No surge rules yet."
          emptyAction={
            <Button onClick={() => setEditing("new")}>Add surge</Button>
          }
        />
      </div>
      {editing && (
        <SurgeDialog
          rule={editing === "new" ? null : editing}
          categories={categories}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            setEditing(null);
            setRules((rs) =>
              rs.some((x) => x.id === saved.id)
                ? rs.map((x) => (x.id === saved.id ? saved : x))
                : [...rs, saved],
            );
          }}
        />
      )}
    </>
  );
}

function SurgeDialog({
  rule,
  categories,
  onClose,
  onSaved,
}: {
  rule: SurgeRule | null;
  categories: AdminCategory[];
  onClose: () => void;
  onSaved: (rule: SurgeRule) => void;
}) {
  const services = categories.flatMap((c) => c.services);
  const [scope, setScope] = useState<SurgeRule["scope"]>(
    rule?.scope ?? "category",
  );
  const [catId, setCatId] = useState(
    rule?.category_id ?? categories[0]?.id ?? "",
  );
  const [svcId, setSvcId] = useState(rule?.service_id ?? services[0]?.id ?? "");
  const [en, setEn] = useState(rule?.label.en ?? "");
  const [hi, setHi] = useState(rule?.label.hi ?? "");
  const [pct, setPct] = useState(rule ? String(rule.pct) : "");
  const [start, setStart] = useState(() =>
    toIstInput(rule ? new Date(rule.starts_at) : DEMO_NOW),
  );
  const [end, setEnd] = useState(() =>
    toIstInput(rule ? new Date(rule.ends_at) : DEMO_NOW + 3 * 86_400_000),
  );
  const [errs, setErrs] = useState<Record<string, string>>({});

  const submit = () => {
    const e: Record<string, string> = {};
    if (!en.trim()) e.en = "Enter the English label.";
    if (!hi.trim()) e.hi = "Enter the Hindi label.";
    const pctN = Number(pct);
    const bad = validateSurge({
      pct: pctN,
      startsLocal: start,
      endsLocal: end,
    });
    if (bad) e[bad.startsWith("Surge") ? "pct" : "window"] = bad;
    setErrs(e);
    if (Object.keys(e).length) return;
    onSaved({
      id: rule?.id ?? `surge-${en.trim().toLowerCase().replace(/\W+/g, "-")}`,
      label: { en: en.trim(), hi: hi.trim() },
      scope,
      category_id: scope === "category" ? catId : null,
      service_id: scope === "service" ? svcId : null,
      pct: pctN,
      starts_at: istInputToIso(start)!,
      ends_at: istInputToIso(end)!,
      active: rule?.active ?? true,
    });
  };

  return (
    <Dialog title={rule ? "Edit surge" : "Add surge"} onClose={onClose}>
      <TextField
        label="Label (English)"
        value={en}
        onChange={(e) => setEn(e.target.value)}
        error={errs.en}
      />
      <TextField
        label="Label (Hindi)"
        lang="hi"
        value={hi}
        onChange={(e) => setHi(e.target.value)}
        error={errs.hi}
      />
      <SelectInput
        label="Applies to"
        value={scope}
        onChange={(v) => setScope(v as SurgeRule["scope"])}
        options={[
          { value: "category", label: "A category" },
          { value: "service", label: "A service" },
        ]}
      />
      {scope === "category" ? (
        <SelectInput
          label="Category"
          value={catId}
          onChange={setCatId}
          options={categories.map((c) => ({ value: c.id, label: c.name.en }))}
        />
      ) : (
        <SelectInput
          label="Service"
          value={svcId}
          onChange={setSvcId}
          options={services.map((s) => ({ value: s.id, label: s.name.en }))}
        />
      )}
      <TextField
        label="Surge (%, 1 to 200)"
        inputMode="numeric"
        value={pct}
        onChange={(e) => setPct(e.target.value)}
        error={errs.pct}
      />
      <TextField
        label="Starts (IST)"
        type="datetime-local"
        value={start}
        onChange={(e) => setStart(e.target.value)}
      />
      <TextField
        label="Ends (IST)"
        type="datetime-local"
        value={end}
        onChange={(e) => setEnd(e.target.value)}
        error={errs.window}
      />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={submit}>{rule ? "Save surge" : "Add surge"}</Button>
      </div>
    </Dialog>
  );
}
