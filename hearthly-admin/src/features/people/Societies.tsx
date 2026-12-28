"use client";

import { DEMO_NOW_ISO } from "@/lib/demo-user";
import { useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Dialog } from "@/components/ui/Dialog";
import {
  FilterBar,
  SearchField,
  SelectField,
  fieldClass,
} from "@/components/ui/FilterBar";
import { Pill, SampleDataPill } from "@/components/ui/Pill";
import {
  type GateApproval,
  type RwaStatus,
  type Society,
  type SocietyInput,
} from "./types";
import { formatDate, formatPhone } from "@/lib/format";
import {
  filterSocieties,
  paginate,
  validateSociety,
  canWritePlaces,
  gateLabel,
  pageCount,
  rangeText,
  rwaPill,
} from "./logic";
import { SOCIETIES } from "./data";

import { Flash, Pager, labelClass } from "./shared";
import { useStaffUser } from "@/lib/useStaffUser";

const PAGE_SIZE = 6;
const inputCls = `${fieldClass} font-normal`;

/** ADM-SOC-01/02: societies list, detail drawer, add and edit. */
export function Societies() {
  const staffUser = useStaffUser();
  const canWrite = canWritePlaces(staffUser.staff_role);
  const [socs, setSocs] = useState<Society[]>(SOCIETIES);
  const [q, setQ] = useState("");
  const [rwa, setRwa] = useState<RwaStatus | "">("");
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const [form, setForm] = useState<Society | "new" | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const filtered = filterSocieties(socs, q, rwa);
  const rows = paginate(filtered, page, PAGE_SIZE);
  const open = socs.find((x) => x.id === openId) ?? null;
  const nul = (v: string) => v.trim() || null;

  function save(f: SocietyInput, existing: Society | null) {
    const contact = {
      contact_name: nul(f.contact_name),
      contact_role: nul(f.contact_role),
      contact_phone: nul(f.contact_phone),
      contact_pref: nul(f.contact_pref),
    };
    if (existing) {
      setSocs((l) =>
        l.map((x) => (x.id === existing.id ? { ...x, ...f, ...contact } : x)),
      );
    } else {
      const n: Society = {
        ...f,
        ...contact,
        id: `new-${socs.length + 1}`,
        active_customers: 0,
        worker_coverage: 0,
        notes: [],
      };
      setSocs((l) => [n, ...l]);
      setQ("");
      setRwa("");
      setPage(1);
    }
  }
  function addNote(id: string, text: string) {
    setSocs((l) =>
      l.map((x) =>
        x.id === id
          ? {
              ...x,
              notes: [{ date: DEMO_NOW_ISO, text }, ...x.notes],
            }
          : x,
      ),
    );
    setFlash("Note added.");
  }

  const cols: Column<Society>[] = [
    {
      key: "n",
      header: "Society",
      cell: (s) => (
        <div className="flex flex-col">
          <span className="font-semibold">{s.name}</span>
          <span className="text-small text-text-muted">{s.sector}</span>
        </div>
      ),
    },
    { key: "t", header: "Towers", numeric: true, cell: (s) => s.towers },
    {
      key: "f",
      header: "Flats (approx.)",
      numeric: true,
      cell: (s) => s.flats.toLocaleString("en-IN"),
    },
    {
      key: "g",
      header: "Gate approval",
      cell: (s) => gateLabel[s.gate_approval],
    },
    {
      key: "c",
      header: "Active customers",
      numeric: true,
      cell: (s) => s.active_customers,
    },
    {
      key: "w",
      header: "Worker coverage",
      numeric: true,
      cell: (s) => s.worker_coverage,
    },
    {
      key: "r",
      header: "RWA partnership",
      cell: (s) => (
        <Pill tone={rwaPill[s.rwa_status].tone}>
          {rwaPill[s.rwa_status].label}
        </Pill>
      ),
    },
    {
      key: "k",
      header: "Contact",
      cell: (s) =>
        s.contact_name ? (
          `${s.contact_name}, ${s.contact_role?.replace("RWA ", "RWA ") ?? ""}`
        ) : (
          <span className="text-text-muted">None yet</span>
        ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Societies and RWAs"
        subtitle="Gate rules and resident welfare association (RWA) partnerships in Greater Noida West."
        actions={
          <div className="flex items-center gap-2.5">
            <SampleDataPill />
            {canWrite && (
              <Button size="main" onClick={() => setForm("new")}>
                Add society
              </Button>
            )}
          </div>
        }
      />
      <Flash message={flash} />
      <div className="flex flex-col gap-5">
        <FilterBar aria-label="Society filters">
          <SearchField
            id="so-search"
            value={q}
            onChange={(v) => {
              setQ(v);
              setPage(1);
            }}
            placeholder="Society, sector or contact"
          />
          <SelectField
            label="RWA partnership"
            id="so-rwa"
            value={rwa}
            onChange={(v) => {
              setRwa(v as RwaStatus | "");
              setPage(1);
            }}
            options={[
              { value: "", label: "All" },
              ...(Object.keys(rwaPill) as RwaStatus[]).map((k) => ({
                value: k,
                label: rwaPill[k].label,
              })),
            ]}
          />
        </FilterBar>
        <div className="flex flex-wrap items-start gap-4">
          <div className="min-w-0 flex-[2_1_560px]">
            <DataTable
              columns={cols}
              rows={rows}
              getRowId={(s) => s.id}
              selectedId={openId}
              onRowClick={(s) => setOpenId(s.id)}
              rowLabel={(s) => `Open ${s.name}`}
              emptyMessage="No societies match these filters."
              footer={
                <Pager
                  page={page}
                  pages={pageCount(filtered.length, PAGE_SIZE)}
                  onPage={setPage}
                  text={rangeText(
                    page,
                    PAGE_SIZE,
                    filtered.length,
                    "societies",
                  )}
                />
              }
            />
          </div>
          {open && (
            <Drawer
              s={open}
              canWrite={canWrite}
              onClose={() => setOpenId(null)}
              onEdit={() => setForm(open)}
              onAddNote={(t) => addNote(open.id, t)}
            />
          )}
        </div>
      </div>
      {form && (
        <SocietyForm
          society={form === "new" ? null : form}
          onClose={() => setForm(null)}
          onDone={(m) => {
            setForm(null);
            setFlash(m);
          }}
          onSave={save}
          all={socs}
        />
      )}
    </>
  );
}

function Drawer({
  s,
  canWrite,
  onClose,
  onEdit,
  onAddNote,
}: {
  s: Society;
  canWrite: boolean;
  onClose: () => void;
  onEdit: () => void;
  onAddNote: (text: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  function addNote() {
    onAddNote(text.trim());
    setText("");
    setAdding(false);
  }
  const pill = rwaPill[s.rwa_status];
  const g = s.gate_rules;
  return (
    <aside
      aria-label={`${s.name} details`}
      className="flex min-w-80 flex-[1_1_340px] flex-col gap-4 rounded-panel border border-line bg-surface p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-screen-title font-bold">{s.name}</h2>
          <p className="text-caption text-text-muted">
            {s.sector} · {s.towers} towers
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close details"
          className="rounded-field px-2 text-body-l"
        >
          ×
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Pill tone={pill.tone}>RWA {pill.label.toLowerCase()}</Pill>
        <span className="text-caption">
          {s.active_customers} active customers · {s.worker_coverage} workers
          nearby
        </span>
      </div>
      <section className="flex flex-col gap-1.5">
        <h3 className="text-body-s font-bold">Gate rules</h3>
        <ul className="flex flex-col gap-1 text-caption">
          <li>
            <b>Approval:</b> {gateLabel[s.gate_approval]}
          </li>
          <li>
            <b>Entry:</b> {g.entry}
          </li>
          <li>
            <b>Worker ID:</b> {g.worker_id}
          </li>
          <li>
            <b>Tools:</b> {g.tools}
          </li>
          <li>
            <b>Service lift:</b> {g.service_lift}
          </li>
        </ul>
      </section>
      <section className="flex flex-col gap-1.5">
        <h3 className="text-body-s font-bold">Partnership notes</h3>
        {s.notes.length === 0 && (
          <p className="text-caption text-text-muted">No notes yet.</p>
        )}
        <ul className="flex flex-col gap-1 text-caption">
          {s.notes.map((n, i) => (
            <li key={i}>
              {formatDate(n.date)}: {n.text}
            </li>
          ))}
        </ul>
        {adding && (
          <div className="flex flex-col gap-2">
            <textarea
              aria-label="Note"
              rows={2}
              value={text}
              onChange={(e) => setText(e.target.value)}
              className={`${inputCls} h-auto py-2`}
            />
            <div className="flex gap-2">
              <Button disabled={!text.trim()} onClick={addNote}>
                Save note
              </Button>
              <Button variant="secondary" onClick={() => setAdding(false)}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </section>
      <section className="flex flex-col gap-1">
        <h3 className="text-body-s font-bold">Contact</h3>
        {s.contact_name ? (
          <>
            <span className="text-caption">
              {s.contact_name}, {s.contact_role}
            </span>
            <span className="text-caption text-text-muted">
              {s.contact_phone ? formatPhone(s.contact_phone) : ""}
              {s.contact_pref ? ` · ${s.contact_pref}` : ""}
            </span>
          </>
        ) : (
          <span className="text-caption text-text-muted">
            No RWA contact yet.
          </span>
        )}
      </section>
      {canWrite && (
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={onEdit}>
            Edit gate rules
          </Button>
          <Button variant="secondary" onClick={() => setAdding(true)}>
            Add note
          </Button>
        </div>
      )}
    </aside>
  );
}

function SocietyForm({
  society,
  all,
  onSave,
  onClose,
  onDone,
}: {
  society: Society | null;
  all: Society[];
  onSave: (f: SocietyInput, existing: Society | null) => void;
  onClose: () => void;
  onDone: (m: string) => void;
}) {
  const [f, setF] = useState<SocietyInput>({
    name: society?.name ?? "",
    sector: society?.sector ?? "",
    towers: society?.towers ?? 1,
    flats: society?.flats ?? 100,
    gate_approval: society?.gate_approval ?? "gate_code",
    rwa_status: society?.rwa_status ?? "not_contacted",
    contact_name: society?.contact_name ?? "",
    contact_role: society?.contact_role ?? "",
    contact_phone: society?.contact_phone ?? "",
    contact_pref: society?.contact_pref ?? "",
    gate_rules: society?.gate_rules ?? {
      entry: "",
      worker_id: "",
      tools: "",
      service_lift: "",
    },
  });
  const busy = false;
  const [err, setErr] = useState<string | null>(null);
  const t = (k: keyof SocietyInput, label: string, type = "text") => (
    <label className={labelClass}>
      {label}
      <input
        type={type}
        value={String(f[k] as string | number)}
        onChange={(e) =>
          setF({
            ...f,
            [k]: type === "number" ? Number(e.target.value) : e.target.value,
          })
        }
        className={inputCls}
      />
    </label>
  );
  const gr = (k: keyof SocietyInput["gate_rules"], label: string) => (
    <label className={labelClass}>
      {label}
      <input
        value={f.gate_rules[k]}
        onChange={(e) =>
          setF({ ...f, gate_rules: { ...f.gate_rules, [k]: e.target.value } })
        }
        className={inputCls}
      />
    </label>
  );
  function submit() {
    const e = validateSociety(f, all, society?.id);
    if (e) {
      setErr(e);
      return;
    }
    onSave(f, society);
    onDone(society ? "Society updated." : "Society added.");
  }
  return (
    <Dialog
      title={society ? `Edit ${society.name}` : "Add society"}
      onClose={onClose}
      busy={busy}
    >
      <div className="flex max-h-96 flex-col gap-3 overflow-y-auto pr-1 text-body-s">
        {t("name", "Society name")}
        {t("sector", "Sector")}
        <div className="grid grid-cols-2 gap-2">
          {t("towers", "Towers", "number")}
          {t("flats", "Flats (approx.)", "number")}
        </div>
        <label className={labelClass}>
          Gate approval
          <select
            value={f.gate_approval}
            onChange={(e) =>
              setF({ ...f, gate_approval: e.target.value as GateApproval })
            }
            className={inputCls}
          >
            {(Object.keys(gateLabel) as GateApproval[]).map((k) => (
              <option key={k} value={k}>
                {gateLabel[k]}
              </option>
            ))}
          </select>
        </label>
        <h3 className="text-body-s font-bold">Gate rules</h3>
        {gr("entry", "Entry")}
        {gr("worker_id", "Worker ID")}
        {gr("tools", "Tools")}
        {gr("service_lift", "Service lift")}
        <h3 className="text-body-s font-bold">RWA</h3>
        <label className={labelClass}>
          Partnership
          <select
            value={f.rwa_status}
            onChange={(e) =>
              setF({ ...f, rwa_status: e.target.value as RwaStatus })
            }
            className={inputCls}
          >
            {(Object.keys(rwaPill) as RwaStatus[]).map((k) => (
              <option key={k} value={k}>
                {rwaPill[k].label}
              </option>
            ))}
          </select>
        </label>
        {t("contact_name", "Contact name")}
        {t("contact_role", "Contact role")}
        {t("contact_phone", "Contact phone")}
        {t("contact_pref", "Contact preference")}
      </div>
      {err && <Banner tone="danger">{err}</Banner>}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button loading={busy} onClick={submit}>
          {society ? "Save changes" : "Add society"}
        </Button>
      </div>
    </Dialog>
  );
}
