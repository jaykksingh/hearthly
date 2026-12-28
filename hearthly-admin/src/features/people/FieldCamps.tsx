"use client";

import { useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { fieldClass } from "@/components/ui/FilterBar";
import { Panel } from "@/components/ui/Panel";
import { Pill, SampleDataPill } from "@/components/ui/Pill";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  type AssistedSignupInput,
  type Camp,
  type CampInput,
  type ResultInput,
  type CampRegistration,
  type Trade,
} from "./types";
import { maskPhone } from "@/lib/format";
import {
  campStatusOf,
  validateCamp,
  campDate,
  campSlots,
  campStatusPill,
  canWritePlaces,
  daysUntil,
  inDaysText,
  regPill,
  slotsLeft,
  time12,
  tradeLabel,
  tradeOptions,
  validateScore,
  validateSignupStep,
} from "./logic";
import { CAMPS, REGISTRATIONS, ymd } from "./data";

import { ConfirmDialog, errorMessage, Flash, labelClass } from "./shared";
import { useStaffUser } from "@/lib/useStaffUser";

const inputCls = `${fieldClass} font-normal`;

/** ADM-CAMP-01..03: camp schedule, registrations, result entry, assisted sign-up. */
export function FieldCamps() {
  const staffUser = useStaffUser();
  const canWrite = canWritePlaces(staffUser.staff_role);
  const [list, setList] = useState<Camp[]>(CAMPS);
  const [regs, setRegs] = useState<CampRegistration[]>(REGISTRATIONS);
  const [flash, setFlash] = useState<string | null>(null);
  const [editing, setEditing] = useState<Camp | "new" | null>(null);
  const [messaging, setMessaging] = useState<Camp | null>(null);
  const [signupFor, setSignupFor] = useState<Camp | null>(null);
  const [campId, setCampId] = useState<string | null>(null);

  function saveCamp(f: CampInput, existing: Camp | null) {
    const bad = validateCamp(f, existing?.booked ?? 0, existing ? "" : ymd(0));
    if (bad) throw new Error(bad);
    if (existing) {
      setList((l) =>
        l.map((c) => {
          if (c.id !== existing.id) return c;
          const n = { ...c, ...f };
          return { ...n, status: campStatusOf(n, ymd(0)) };
        }),
      );
    } else {
      const n: Camp = {
        ...f,
        id: `camp-new-${list.length + 1}`,
        booked: 0,
        status: "open",
      };
      setList((l) => [...l, n].sort((a, b) => a.date.localeCompare(b.date)));
      setCampId(n.id);
    }
  }
  function saveResult(reg: CampRegistration, input: ResultInput) {
    const result = {
      outcome: input.outcome,
      score: input.score,
      retest_date:
        input.outcome === "fail" ? (input.retest_date ?? null) : null,
      note: input.note,
      draft: Boolean(input.draft),
    };
    setRegs((rs) =>
      rs.map((r) =>
        r.id !== reg.id
          ? r
          : {
              ...r,
              result,
              ...(result.draft
                ? {}
                : {
                    tier:
                      result.outcome === "pass"
                        ? ("full" as const)
                        : ("helper" as const),
                    status:
                      result.outcome === "fail"
                        ? ("retest" as const)
                        : ("checked_in" as const),
                  }),
            },
      ),
    );
  }
  function register(camp: Camp, f: AssistedSignupInput) {
    if (camp.booked >= camp.capacity)
      throw new Error("This camp is full. Pick another date.");
    setRegs((rs) => [
      ...rs,
      {
        id: `reg-new-${rs.length + 1}`,
        camp_id: camp.id,
        worker_name: f.full_name.trim(),
        phone: `+91${f.phone.replace(/\D/g, "").slice(-10)}`,
        trade: f.trade,
        slot: f.slot,
        status: "confirmed",
        tier: "helper",
        result: null,
      },
    ]);
    setList((l) =>
      l.map((c) => {
        if (c.id !== camp.id) return c;
        const n = { ...c, booked: c.booked + 1 };
        return { ...n, status: campStatusOf(n, ymd(0)) };
      }),
    );
  }
  const upcoming = list.filter(
    (c) => c.status !== "completed" && c.status !== "cancelled",
  );
  const active = list.find((c) => c.id === campId) ?? upcoming[0] ?? list[0];

  return (
    <>
      <PageHeader
        title="Field camps and skill tests"
        subtitle="Workers pass a hands-on test to move from helper tier to a trade tier."
        actions={
          <div className="flex items-center gap-2.5">
            <SampleDataPill />
            {canWrite && (
              <Button size="main" onClick={() => setEditing("new")}>
                Schedule camp
              </Button>
            )}
          </div>
        }
      />
      <Flash message={flash} />
      {!canWrite && (
        <Banner tone="neutral" className="mb-4">
          Your role can view camps but not change them.
        </Banner>
      )}
      <div className="flex flex-col gap-5">
        {upcoming.length === 0 ? (
          <Panel>
            <EmptyState
              message="No camps scheduled."
              action={
                canWrite ? (
                  <Button onClick={() => setEditing("new")}>
                    Schedule camp
                  </Button>
                ) : undefined
              }
            />
          </Panel>
        ) : (
          <section
            aria-label="Upcoming camps"
            className="grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] gap-4"
          >
            {upcoming.map((c) => (
              <CampCard
                key={c.id}
                camp={c}
                canWrite={canWrite}
                selected={active?.id === c.id}
                onSelect={() => setCampId(c.id)}
                onEdit={() => setEditing(c)}
                onMessage={() => setMessaging(c)}
                onSignup={() => setSignupFor(c)}
              />
            ))}
          </section>
        )}
        {active && (
          <Registrations
            camps={list}
            regs={regs.filter((r) => r.camp_id === active.id)}
            camp={active}
            onCamp={setCampId}
            canWrite={canWrite}
            onSignup={() => setSignupFor(active)}
            onSaveResult={saveResult}
            onFlash={setFlash}
          />
        )}
      </div>

      {editing && (
        <CampForm
          camp={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onDone={(m) => {
            setEditing(null);
            setFlash(m);
          }}
          onSave={(f) => saveCamp(f, editing === "new" ? null : editing)}
        />
      )}
      {messaging && (
        <ConfirmDialog
          title="Message registered workers"
          confirmLabel="Send message"
          onClose={() => setMessaging(null)}
          onDone={(m) => {
            setMessaging(null);
            setFlash(m);
          }}
          run={async () => `Reminder sent to ${messaging.booked} workers.`}
        >
          <p>
            Send a reminder for {campDate(messaging.date)} to everyone
            registered ({messaging.booked}) by SMS and push.
          </p>
        </ConfirmDialog>
      )}
      {signupFor && (
        <SignupDialog
          camp={signupFor}
          onClose={() => setSignupFor(null)}
          onDone={(m) => {
            setSignupFor(null);
            setFlash(m);
            setCampId(signupFor.id);
          }}
          onRegister={(f) => register(signupFor, f)}
        />
      )}
    </>
  );
}

function CampCard({
  camp: c,
  canWrite,
  selected,
  onSelect,
  onEdit,
  onMessage,
  onSignup,
}: {
  camp: Camp;
  canWrite: boolean;
  selected: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onMessage: () => void;
  onSignup: () => void;
}) {
  const pill = campStatusPill[c.status];
  const pct = Math.min(100, Math.round((c.booked / c.capacity) * 100));
  const d = daysUntil(c.date);
  return (
    <article
      className={`flex flex-col gap-3 rounded-card border bg-surface p-4 ${selected ? "border-marigold" : "border-line"}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-display text-screen-title font-bold">
            {campDate(c.date)}
          </h2>
          <span className="text-caption text-text-muted">
            {time12(c.start_time)} to {time12(c.end_time)} · {inDaysText(d)}
          </span>
        </div>
        <Pill tone={pill.tone}>{pill.label}</Pill>
      </div>
      <div className="flex h-20 items-center justify-center rounded-control bg-indigo-soft px-3 text-center text-caption font-semibold text-text-muted">
        {c.venue}, {c.area}
      </div>
      <div className="flex flex-col gap-1.5">
        <div className="flex justify-between text-caption">
          <span className="font-semibold">Slots booked</span>
          <span>
            {c.booked} of {c.capacity}
          </span>
        </div>
        <div
          className="h-2 rounded-pill bg-indigo-soft"
          role="progressbar"
          aria-label="Slots booked"
          aria-valuenow={c.booked}
          aria-valuemax={c.capacity}
        >
          <div
            className={`h-2 rounded-pill ${c.status === "full" ? "bg-rose" : c.status === "filling_up" ? "bg-marigold" : "bg-leaf"}`}
            style={{ width: `${pct}%` }}
          />
        </div>
        {c.status === "full" && (
          <span className="text-small font-semibold text-rose-text">
            Camp full. New sign-ups are blocked.
          </span>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {c.trades.map((t) => (
          <Pill key={t}>{tradeLabel[t]}</Pill>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={onSelect} aria-pressed={selected}>
          View registrations
        </Button>
        {canWrite && (
          <Button variant="secondary" onClick={onEdit}>
            Edit camp
          </Button>
        )}
        {canWrite && (
          <Button variant="secondary" onClick={onMessage}>
            Message registered workers
          </Button>
        )}
        {canWrite && (
          <Button
            variant="secondary"
            disabled={c.status === "full"}
            onClick={onSignup}
          >
            {c.status === "full"
              ? `Sign up worker (camp full)`
              : "Sign up worker"}
          </Button>
        )}
      </div>
    </article>
  );
}

function Registrations({
  camps,
  regs,
  camp,
  onCamp,
  canWrite,
  onSignup,
  onSaveResult,
  onFlash,
}: {
  camps: Camp[];
  regs: CampRegistration[];
  camp: Camp;
  onCamp: (id: string) => void;
  canWrite: boolean;
  onSignup: () => void;
  onSaveResult: (reg: CampRegistration, input: ResultInput) => void;
  onFlash: (m: string) => void;
}) {
  const [entering, setEntering] = useState<string | null>(null);
  const rows = regs;
  const sel = rows.find((r) => r.id === entering) ?? null;
  const cols: Column<CampRegistration>[] = [
    {
      key: "w",
      header: "Worker",
      cell: (r) => (
        <span className="font-semibold">
          {r.worker_name}
          <span className="block text-small font-normal text-text-muted">
            {maskPhone(r.phone)}
          </span>
        </span>
      ),
    },
    { key: "t", header: "Trade", cell: (r) => tradeLabel[r.trade] },
    { key: "s", header: "Slot", cell: (r) => r.slot },
    {
      key: "st",
      header: "Status",
      cell: (r) => (
        <Pill tone={regPill[r.status].tone}>{regPill[r.status].label}</Pill>
      ),
    },
    {
      key: "res",
      header: "Result",
      cell: (r) =>
        r.result ? (
          <Pill
            tone={
              r.result.draft
                ? "neutral"
                : r.result.outcome === "pass"
                  ? "success"
                  : "danger"
            }
          >
            {r.result.draft
              ? "Draft"
              : r.result.outcome === "pass"
                ? "Passed"
                : "Failed"}
            {r.result.score !== null ? ` · ${r.result.score}` : ""}
          </Pill>
        ) : (
          <span className="text-text-muted">Not entered</span>
        ),
    },
    {
      key: "a",
      header: "",
      cell: (r) =>
        canWrite ? (
          <Button
            variant="secondary"
            onClick={() => setEntering(r.id)}
            aria-label={`Enter result for ${r.worker_name}`}
          >
            Enter result
          </Button>
        ) : null,
    },
  ];
  return (
    <>
      <DataTable
        title={`Registrations · ${campDate(camp.date)}`}
        actions={
          <div className="flex items-center gap-2">
            <select
              aria-label="Camp date"
              value={camp.id}
              onChange={(e) => onCamp(e.target.value)}
              className={fieldClass}
            >
              {camps.map((c) => (
                <option key={c.id} value={c.id}>
                  {campDate(c.date)}
                </option>
              ))}
            </select>
            {canWrite && (
              <Button
                variant="secondary"
                disabled={camp.status === "full"}
                onClick={onSignup}
              >
                Sign up worker
              </Button>
            )}
          </div>
        }
        columns={cols}
        rows={rows}
        getRowId={(r) => r.id}
        emptyMessage="No one has registered for this camp yet."
      />
      {sel && (
        <ResultForm
          reg={sel}
          onClose={() => setEntering(null)}
          onSave={(input) => onSaveResult(sel, input)}
          onSaved={(m) => {
            onFlash(m);
            setEntering(null);
          }}
        />
      )}
    </>
  );
}

function ResultForm({
  reg,
  onSave,
  onClose,
  onSaved,
}: {
  onSave: (input: ResultInput) => void;
  reg: CampRegistration;
  onClose: () => void;
  onSaved: (m: string) => void;
}) {
  const [outcome, setOutcome] = useState<"pass" | "fail">(
    reg.result?.outcome ?? "pass",
  );
  const [score, setScore] = useState(reg.result?.score?.toString() ?? "");
  const [retest, setRetest] = useState(reg.result?.retest_date ?? "");
  const [note, setNote] = useState(reg.result?.note ?? "");
  const [busy, setBusy] = useState<"draft" | "final" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const scoreErr = validateScore(score);
  const retestMissing = outcome === "fail" && !retest;

  async function save(draft: boolean) {
    setBusy(draft ? "draft" : "final");
    setErr(null);
    try {
      onSave({
        outcome,
        score: score.trim() === "" ? null : Number(score),
        retest_date: outcome === "fail" ? retest || null : null,
        note,
        draft,
      });
      onSaved(
        draft
          ? "Draft saved."
          : outcome === "pass"
            ? `${reg.worker_name} moved to Full tier.`
            : `${reg.worker_name} stays in Helper tier. Retest booked.`,
      );
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Panel
      title={`Enter result · ${reg.worker_name}, ${tradeLabel[reg.trade]}`}
      actions={
        <span className="text-caption text-text-muted">
          The worker sees the result in the Partner app right away.
        </span>
      }
      bodyClassName="flex flex-col gap-4 p-4"
      aria-label="Results entry"
    >
      <div className="flex flex-wrap items-start gap-4">
        <fieldset className="flex min-w-64 flex-[1_1_260px] flex-col gap-2.5 rounded-panel border border-line p-3">
          <legend className="px-1.5 text-eyebrow font-semibold tracking-wider text-text-muted uppercase">
            Result
          </legend>
          <label
            className={`flex min-h-11 items-center gap-2.5 rounded-control border px-3 font-semibold ${outcome === "pass" ? "border-2 border-leaf bg-leaf-soft text-leaf-text" : "border-line"}`}
          >
            <input
              type="radio"
              name="result"
              checked={outcome === "pass"}
              onChange={() => setOutcome("pass")}
            />{" "}
            Pass: move to Full tier (trade tier)
          </label>
          <label
            className={`flex min-h-11 items-center gap-2.5 rounded-control border px-3 font-semibold ${outcome === "fail" ? "border-2 border-rose bg-rose-soft text-rose-text" : "border-line"}`}
          >
            <input
              type="radio"
              name="result"
              checked={outcome === "fail"}
              onChange={() => setOutcome("fail")}
            />{" "}
            Fail: stay in Helper tier
          </label>
        </fieldset>
        <div className="flex min-w-52 flex-[1_1_220px] flex-col gap-2">
          <label className={labelClass}>
            Practical score (0 to 100)
            <input
              inputMode="numeric"
              value={score}
              onChange={(e) => setScore(e.target.value)}
              className={inputCls}
              aria-invalid={scoreErr ? true : undefined}
            />
          </label>
          {scoreErr && (
            <span className="text-caption font-semibold text-rose-text">
              {scoreErr}
            </span>
          )}
          <label className={labelClass}>
            Retest date (only if fail)
            <input
              type="date"
              value={retest}
              disabled={outcome !== "fail"}
              onChange={(e) => setRetest(e.target.value)}
              className={`${inputCls} disabled:bg-page`}
            />
          </label>
        </div>
        <label className={`${labelClass} min-w-64 flex-[1_1_260px]`}>
          Tester note
          <textarea
            rows={4}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={`${inputCls} h-auto resize-none py-2`}
          />
        </label>
      </div>
      {err && <Banner tone="danger">{err}</Banner>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="secondary"
          loading={busy === "draft"}
          disabled={!!scoreErr || busy !== null}
          onClick={() => void save(true)}
        >
          Save draft
        </Button>
        <Button
          loading={busy === "final"}
          disabled={!!scoreErr || retestMissing || busy !== null}
          onClick={() => void save(false)}
        >
          {retestMissing
            ? "Save result (pick a retest date)"
            : "Save result and update tier"}
        </Button>
      </div>
    </Panel>
  );
}

function CampForm({
  camp,
  onSave,
  onClose,
  onDone,
}: {
  onSave: (f: CampInput) => void;
  camp: Camp | null;
  onClose: () => void;
  onDone: (m: string) => void;
}) {
  const [f, setF] = useState<CampInput>({
    date: camp?.date ?? "",
    start_time: camp?.start_time ?? "09:00",
    end_time: camp?.end_time ?? "15:00",
    venue: camp?.venue ?? "",
    area: camp?.area ?? "Greater Noida West",
    capacity: camp?.capacity ?? 30,
    trades: camp?.trades ?? [],
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const toggle = (t: Trade) =>
    setF((s) => ({
      ...s,
      trades: s.trades.includes(t)
        ? s.trades.filter((x) => x !== t)
        : [...s.trades, t],
    }));
  async function submit() {
    setBusy(true);
    setErr(null);
    try {
      onSave(f);
      onDone(camp ? "Camp updated." : "Camp scheduled.");
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      title={camp ? "Edit camp" : "Schedule camp"}
      onClose={onClose}
      busy={busy}
    >
      <div className="flex flex-col gap-3 text-body-s">
        <label className={labelClass}>
          Venue
          <input
            value={f.venue}
            onChange={(e) => setF({ ...f, venue: e.target.value })}
            className={inputCls}
          />
        </label>
        <label className={labelClass}>
          Area
          <input
            value={f.area}
            onChange={(e) => setF({ ...f, area: e.target.value })}
            className={inputCls}
          />
        </label>
        <div className="grid grid-cols-3 gap-2">
          <label className={labelClass}>
            Date
            <input
              type="date"
              value={f.date}
              onChange={(e) => setF({ ...f, date: e.target.value })}
              className={inputCls}
            />
          </label>
          <label className={labelClass}>
            Starts
            <input
              type="time"
              value={f.start_time}
              onChange={(e) => setF({ ...f, start_time: e.target.value })}
              className={inputCls}
            />
          </label>
          <label className={labelClass}>
            Ends
            <input
              type="time"
              value={f.end_time}
              onChange={(e) => setF({ ...f, end_time: e.target.value })}
              className={inputCls}
            />
          </label>
        </div>
        <label className={labelClass}>
          Capacity (workers)
          <input
            type="number"
            min={1}
            value={f.capacity}
            onChange={(e) => setF({ ...f, capacity: Number(e.target.value) })}
            className={inputCls}
          />
        </label>
        <fieldset className="flex flex-col gap-1.5">
          <legend className="text-small font-semibold text-text-muted">
            Trades tested
          </legend>
          <div className="flex flex-wrap gap-2">
            {tradeOptions.map((o) => (
              <label
                key={o.value}
                className="flex items-center gap-1.5 text-caption"
              >
                <input
                  type="checkbox"
                  checked={f.trades.includes(o.value)}
                  onChange={() => toggle(o.value)}
                />
                {o.label}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      {err && <Banner tone="danger">{err}</Banner>}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button loading={busy} onClick={() => void submit()}>
          {camp ? "Save changes" : "Schedule camp"}
        </Button>
      </div>
    </Dialog>
  );
}

const STEPS = ["Worker", "ID and UPI", "Slot and review"] as const;

/** ADM-CAMP-03: assisted sign-up, three steps then a mock submit. */
function SignupDialog({
  camp,
  onRegister,
  onClose,
  onDone,
}: {
  onRegister: (f: AssistedSignupInput) => void;
  camp: Camp;
  onClose: () => void;
  onDone: (m: string) => void;
}) {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [f, setF] = useState({
    full_name: "",
    phone: "",
    trade: camp.trades[0] ?? ("helper" as Trade),
    experience_years: 1,
    aadhaar_last4: "",
    upi_id: "",
    consent: false,
    slot: "",
  });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const slots = campSlots(camp.start_time, camp.end_time);

  function next() {
    const e = validateSignupStep(step, f);
    setErrors(e);
    if (Object.keys(e).length === 0) setStep((s) => (s + 1) as 0 | 1 | 2);
  }
  async function submit() {
    const e = validateSignupStep(2, f);
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    setErr(null);
    try {
      const body: AssistedSignupInput = { ...f };
      onRegister(body);
      onDone(
        `${f.full_name} registered for ${campDate(camp.date)} at ${f.slot}.`,
      );
    } catch (x) {
      setErr(errorMessage(x));
    } finally {
      setBusy(false);
    }
  }
  const field = (
    k: keyof typeof f,
    label: string,
    props: React.InputHTMLAttributes<HTMLInputElement> = {},
  ) => (
    <label className={labelClass}>
      {label}
      <input
        value={String(f[k])}
        onChange={(e) => setF({ ...f, [k]: e.target.value })}
        className={inputCls}
        aria-invalid={errors[k] ? true : undefined}
        {...props}
      />
      {errors[k] && (
        <span className="text-caption font-semibold text-rose-text">
          {errors[k]}
        </span>
      )}
    </label>
  );
  return (
    <Dialog
      title={`Sign up a worker · ${campDate(camp.date)}`}
      onClose={onClose}
      busy={busy}
    >
      <ol className="flex gap-2 text-caption" aria-label="Steps">
        {STEPS.map((s, i) => (
          <li
            key={s}
            aria-current={i === step ? "step" : undefined}
            className={`rounded-pill px-3 py-1 ${i === step ? "bg-ink font-bold text-white" : i < step ? "bg-leaf-soft text-leaf-text" : "bg-indigo-soft text-text-muted"}`}
          >
            {i + 1}. {s}
          </li>
        ))}
      </ol>
      <div className="flex flex-col gap-3 text-body-s">
        {step === 0 && (
          <>
            {field("full_name", "Full name")}
            {field("phone", "Mobile number", {
              inputMode: "tel",
              placeholder: "10 digits",
            })}
            <label className={labelClass}>
              Trade
              <select
                value={f.trade}
                onChange={(e) => setF({ ...f, trade: e.target.value as Trade })}
                className={inputCls}
              >
                {tradeOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            {field("experience_years", "Years of experience", {
              type: "number",
              min: 0,
            })}
          </>
        )}
        {step === 1 && (
          <>
            {field("aadhaar_last4", "Aadhaar, last 4 digits", {
              inputMode: "numeric",
              maxLength: 4,
            })}
            {field("upi_id", "UPI ID", { placeholder: "name@bank" })}
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={f.consent}
                onChange={(e) => setF({ ...f, consent: e.target.checked })}
                className="mt-1"
              />
              <span>
                The worker agrees to police verification and to share ID with
                the platform.
              </span>
            </label>
            {errors.consent && (
              <span className="text-caption font-semibold text-rose-text">
                {errors.consent}
              </span>
            )}
          </>
        )}
        {step === 2 && (
          <>
            <label className={labelClass}>
              Slot
              <select
                value={f.slot}
                onChange={(e) => setF({ ...f, slot: e.target.value })}
                className={inputCls}
                aria-invalid={errors.slot ? true : undefined}
              >
                <option value="">Pick a slot</option>
                {slots.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              {errors.slot && (
                <span className="text-caption font-semibold text-rose-text">
                  {errors.slot}
                </span>
              )}
            </label>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-control bg-page p-3">
              <dt className="text-text-muted">Worker</dt>
              <dd>{f.full_name}</dd>
              <dt className="text-text-muted">Mobile</dt>
              <dd>{maskPhone(f.phone)}</dd>
              <dt className="text-text-muted">Trade</dt>
              <dd>
                {tradeLabel[f.trade]}, {f.experience_years} years
              </dd>
              <dt className="text-text-muted">UPI</dt>
              <dd>{f.upi_id}</dd>
              <dt className="text-text-muted">Spots left</dt>
              <dd>
                {slotsLeft(camp)} of {camp.capacity}
              </dd>
            </dl>
          </>
        )}
      </div>
      {err && (
        <Banner tone="danger" onRetry={() => void submit()}>
          {err}
        </Banner>
      )}
      <div className="flex justify-between gap-2">
        <Button
          variant="secondary"
          onClick={
            step === 0 ? onClose : () => setStep((s) => (s - 1) as 0 | 1 | 2)
          }
          disabled={busy}
        >
          {step === 0 ? "Cancel" : "Back"}
        </Button>
        {step < 2 ? (
          <Button onClick={next}>Next</Button>
        ) : (
          <Button loading={busy} onClick={() => void submit()}>
            Register worker
          </Button>
        )}
      </div>
    </Dialog>
  );
}
