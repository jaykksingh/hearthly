"use client";

import { DEMO_NOW_ISO } from "@/lib/demo-user";
import { Scale } from "lucide-react";
import { useState } from "react";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel } from "@/components/ui/Panel";
import { Pill } from "@/components/ui/Pill";
import { Tabs } from "@/components/ui/Tabs";
import { cn } from "@/components/ui/cn";
import { formatDateTime, formatMoney } from "@/lib/format";
import { paiseToRupees, rupeesToPaise } from "@/lib/money";

import { openDisputes, resolvedDisputes } from "./data";
import type {
  DisputeAction,
  DisputeDetail,
  DisputeListItem,
  DisputeStatus,
} from "./types";
import { Pager } from "@/features/control/Pager";
import { useNow } from "@/features/control/useNow";
import {
  actionLabel,
  allowedActions,
  defaultAmount,
  needsAmount,
  resolutionLabel,
  slaOf,
} from "./logic";
import { useStaffUser } from "@/lib/useStaffUser";

const PAGE_SIZE = 10;

/** ADM-DIS-01/02: disputes queue with SLA timers and resolution actions. */
export function DisputesDesk() {
  const [status, setStatus] = useState<DisputeStatus>("open");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const now = useNow();

  const [all, setAll] = useState<DisputeDetail[]>(() => [
    ...openDisputes(),
    ...resolvedDisputes(),
  ]);
  const counts = {
    open: all.filter((d) => d.status === "open").length,
    resolved: all.filter((d) => d.status === "resolved").length,
  };
  const filtered = all
    .filter((d) => d.status === status)
    .sort((a, b) =>
      status === "open"
        ? +new Date(a.due_at) - +new Date(b.due_at)
        : +new Date(b.resolution!.at) - +new Date(a.resolution!.at),
    );
  const items = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const activeId =
    selected && items.some((i) => i.id === selected)
      ? selected
      : (items[0]?.id ?? null);
  const active = all.find((d) => d.id === activeId) ?? null;

  const resolve = (
    id: string,
    action: DisputeAction,
    note: string,
    amount_paise: number | undefined,
    label: string,
  ) => {
    setAll((xs) =>
      xs.map((d) =>
        d.id === id
          ? {
              ...d,
              status: "resolved" as const,
              resolution: {
                action,
                note,
                amount_paise,
                by: "You",
                at: DEMO_NOW_ISO,
              },
            }
          : d,
      ),
    );
    setNotice(label);
  };

  const switchTab = (s: DisputeStatus) => {
    setStatus(s);
    setPage(1);
    setSelected(null);
  };

  return (
    <div className="flex flex-col gap-4">
      {notice && <Banner tone="success">{notice}</Banner>}
      <div className="flex flex-wrap items-start gap-4">
        <Panel aria-label="Dispute list" className="min-w-72 flex-1 basis-80">
          <div className="px-4">
            <Tabs
              label="Dispute status"
              value={status}
              onChange={(v) => switchTab(v as DisputeStatus)}
              items={[
                { id: "open", label: "Open", count: counts.open },
                {
                  id: "resolved",
                  label: "Resolved",
                  count: counts.resolved,
                },
              ]}
            />
          </div>
          {items.length === 0 ? (
            <EmptyState
              icon={Scale}
              message={
                status === "open"
                  ? "No open disputes. Nice."
                  : "Nothing resolved yet."
              }
            />
          ) : (
            <ul>
              {items.map((d) => (
                <DisputeRow
                  key={d.id}
                  d={d}
                  now={now}
                  active={d.id === activeId}
                  onClick={() => setSelected(d.id)}
                />
              ))}
            </ul>
          )}
          {filtered.length > PAGE_SIZE && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
              <Pager
                page={page}
                pageSize={PAGE_SIZE}
                total={filtered.length}
                onPage={setPage}
                noun="disputes"
              />
            </div>
          )}
        </Panel>

        <section
          aria-label="Dispute detail"
          className="min-w-0 flex-[2_1_35rem]"
        >
          {active ? (
            <Detail d={active} now={now} onResolve={resolve} />
          ) : (
            <Panel>
              <EmptyState icon={Scale} message="Select a dispute to review." />
            </Panel>
          )}
        </section>
      </div>
    </div>
  );
}

function DisputeRow({
  d,
  now,
  active,
  onClick,
}: {
  d: DisputeListItem;
  now: number;
  active: boolean;
  onClick: () => void;
}) {
  const sla = slaOf(d.due_at, now);
  return (
    <li>
      <button
        type="button"
        aria-current={active || undefined}
        onClick={onClick}
        className={cn(
          "flex w-full flex-col gap-1 border-b border-l-4 border-b-line px-4 py-3 text-left",
          active
            ? "border-l-marigold bg-marigold-soft"
            : "border-l-transparent",
        )}
      >
        <span className="flex justify-between gap-2">
          <b>{d.title}</b>
          {d.status === "open" ? (
            <span
              className={cn(
                "text-eyebrow font-bold whitespace-nowrap",
                sla.tone === "danger" && "text-rose-text",
                sla.tone === "warning" && "text-marigold-text",
                sla.tone === "neutral" && "text-text-muted",
              )}
            >
              {sla.label}
            </span>
          ) : (
            <Pill tone="success">
              {d.resolution ? resolutionLabel(d.resolution.action) : "Resolved"}
            </Pill>
          )}
        </span>
        <span className="text-caption text-text-muted">{d.summary}</span>
      </button>
    </li>
  );
}

function Detail({
  d,
  now,
  onResolve,
}: {
  d: DisputeDetail;
  now: number;
  onResolve: (
    id: string,
    action: DisputeAction,
    note: string,
    amount: number | undefined,
    label: string,
  ) => void;
}) {
  const staffUser = useStaffUser();
  const [action, setAction] = useState<DisputeAction | null>(null);
  const allowed = allowedActions(d, staffUser.staff_role);
  const sla = slaOf(d.due_at, now);

  return (
    <Panel bodyClassName="flex flex-col gap-4.5 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-display text-screen-title font-bold">
            {d.title} · {formatMoney(d.amount_paise / 100)}
          </h2>
          <span className="text-text-muted">
            {d.booking_ref} · {d.service} · {d.place} · {d.customer} and{" "}
            {d.worker}
          </span>
        </div>
        {d.status === "open" ? (
          <div
            className={cn(
              "flex flex-col items-end rounded-control px-3.5 py-2",
              sla.breached ? "bg-rose-soft" : "bg-marigold-soft",
            )}
          >
            <span
              className={cn(
                "text-eyebrow font-semibold tracking-[0.08em] uppercase",
                sla.breached ? "text-rose-text" : "text-marigold-text",
              )}
            >
              SLA
            </span>
            <span
              className={cn(
                "font-display text-price font-bold tabular-nums",
                sla.breached ? "text-rose-text" : "text-marigold-text",
              )}
            >
              {sla.label}
            </span>
          </div>
        ) : (
          <Pill tone="success">Resolved</Pill>
        )}
      </div>

      {d.bill && (
        <div className="flex flex-wrap gap-4">
          <div
            role="img"
            aria-label="Photo of the shop bill"
            className="grid h-55 w-50 shrink-0 place-items-center rounded-control bg-indigo-soft p-2 text-center text-small text-text-muted"
          >
            Bill photo
            <br />
            {d.bill.caption}
          </div>
          <div className="min-w-0 flex-1 basis-80 overflow-x-auto rounded-control border border-line">
            <table className="w-full min-w-85 border-collapse text-body-s tabular-nums">
              <thead>
                <tr className="bg-page text-left text-small text-text-muted">
                  <th className="px-3 py-2 font-semibold">Item</th>
                  <th className="px-3 py-2 text-right font-semibold">
                    On bill
                  </th>
                  <th className="px-3 py-2 text-right font-semibold">
                    Shop rate
                  </th>
                </tr>
              </thead>
              <tbody>
                {d.bill.lines.map((l) => (
                  <tr key={l.item} className="border-t border-line">
                    <td className="px-3 py-2">{l.item}</td>
                    <td className="px-3 py-2 text-right">
                      {formatMoney(l.on_bill_paise / 100)}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {formatMoney(l.market_paise / 100)}
                    </td>
                  </tr>
                ))}
                <tr className="border-t border-line bg-marigold-soft font-bold">
                  <td className="px-3 py-2">Disputed total</td>
                  <td className="px-3 py-2 text-right">
                    {formatMoney(d.bill.disputed_on_bill_paise / 100)}
                  </td>
                  <td className="px-3 py-2 text-right">
                    {formatMoney(d.bill.disputed_market_paise / 100)}
                  </td>
                </tr>
              </tbody>
            </table>
            <p className="border-t border-line px-3 py-2.5 text-caption text-text-muted">
              Local shop rate for the same items is{" "}
              {formatMoney(d.bill.disputed_market_paise / 100)}, so{" "}
              {formatMoney(
                (d.bill.disputed_on_bill_paise - d.bill.disputed_market_paise) /
                  100,
              )}{" "}
              is above market.
            </p>
          </div>
        </div>
      )}

      {d.chat.length > 0 && (
        <div className="flex flex-col gap-2 rounded-control bg-page px-3.5 py-3">
          <span className="text-eyebrow font-semibold tracking-[0.08em] text-text-muted uppercase">
            Chat excerpt
          </span>
          {d.chat.map((c, i) => (
            <div key={i} className="flex flex-col gap-0.5">
              <b className="text-caption">
                {c.who} · {c.at}
              </b>
              <span>{c.text}</span>
            </div>
          ))}
        </div>
      )}

      {d.status === "resolved" && d.resolution ? (
        <Banner tone="success">
          {resolutionLabel(d.resolution.action)} by {d.resolution.by},{" "}
          {formatDateTime(d.resolution.at)}
          {d.resolution.amount_paise
            ? ` (${formatMoney(d.resolution.amount_paise / 100)})`
            : ""}
          . Note: {d.resolution.note}
        </Banner>
      ) : allowed.length === 0 ? (
        <Banner tone="neutral">
          Your role can review disputes but not resolve them.
        </Banner>
      ) : (
        <div className="flex flex-wrap gap-2.5">
          {allowed.map((a, i) => (
            <Button
              key={a}
              size="main"
              variant={
                i === 0
                  ? "primary"
                  : a === "refund"
                    ? "destructive"
                    : "secondary"
              }
              onClick={() => setAction(a)}
            >
              {actionLabel(a, d)}
            </Button>
          ))}
        </div>
      )}
      <p className="text-caption text-text-muted">
        Materials are paid at cost with no markup. Every resolution needs a note
        and is recorded in the audit log.
      </p>

      {action && (
        <ResolveDialog
          d={d}
          action={action}
          onClose={() => setAction(null)}
          onConfirm={(note, amount) => {
            setAction(null);
            onResolve(
              d.id,
              action,
              note,
              amount,
              `${actionLabel(action, d)}: ${d.booking_ref} resolved.`,
            );
          }}
        />
      )}
    </Panel>
  );
}

function ResolveDialog({
  d,
  action,
  onClose,
  onConfirm,
}: {
  d: DisputeDetail;
  action: DisputeAction;
  onClose: () => void;
  onConfirm: (note: string, amount: number | undefined) => void;
}) {
  const [note, setNote] = useState("");
  const [amount, setAmount] = useState(
    needsAmount(action) ? paiseToRupees(defaultAmount(action, d)) : "",
  );
  const [fieldErr, setFieldErr] = useState<{ note?: string; amount?: string }>(
    {},
  );

  function submit() {
    const e: typeof fieldErr = {};
    if (note.trim().length < 5) e.note = "Add a note of at least 5 characters.";
    const paise = needsAmount(action) ? rupeesToPaise(amount) : undefined;
    if (needsAmount(action) && (!paise || paise > d.amount_paise))
      e.amount = `Enter an amount up to ${formatMoney(d.amount_paise / 100)}.`;
    setFieldErr(e);
    if (e.note || e.amount) return;
    onConfirm(note.trim(), paise ?? undefined);
  }

  return (
    <Dialog title={`${actionLabel(action, d)}?`} onClose={onClose}>
      <p className="text-body-s">
        {d.title} · {d.booking_ref}. Both sides are told the decision and the
        note.
      </p>
      {needsAmount(action) && (
        <div className="flex flex-col gap-1">
          <label htmlFor="dsp-amount" className="text-body-s font-semibold">
            Amount (₹)
          </label>
          <input
            id="dsp-amount"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            aria-invalid={fieldErr.amount ? true : undefined}
            className="h-12 rounded-control border border-line px-3.5 tabular-nums"
          />
          {fieldErr.amount && (
            <span className="text-caption font-semibold text-rose-text">
              {fieldErr.amount}
            </span>
          )}
        </div>
      )}
      <div className="flex flex-col gap-1">
        <label htmlFor="dsp-note" className="text-body-s font-semibold">
          Note
        </label>
        <textarea
          id="dsp-note"
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          aria-invalid={fieldErr.note ? true : undefined}
          className="rounded-control border border-line px-3.5 py-2.5"
        />
        {fieldErr.note && (
          <span className="text-caption font-semibold text-rose-text">
            {fieldErr.note}
          </span>
        )}
      </div>
      <div className="flex flex-wrap justify-end gap-2.5">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant={
            action === "refund" || action === "close"
              ? "destructive"
              : "primary"
          }
          onClick={submit}
        >
          Confirm
        </Button>
      </div>
    </Dialog>
  );
}
