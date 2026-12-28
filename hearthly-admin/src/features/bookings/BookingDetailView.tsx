"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronLeft } from "lucide-react";
import { Banner } from "@/components/ui/Banner";
import { Button, buttonClass } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel } from "@/components/ui/Panel";
import { Pill, SampleDataPill } from "@/components/ui/Pill";

import { canDoMoney } from "@/lib/access";
import {
  formatDate,
  formatDateTime,
  formatMoney,
  formatTime,
  initials,
  maskPhone,
} from "@/lib/format";
import { cn } from "@/components/ui/cn";
import { getBookingDetail } from "./data";
import { CancelBookingDialog, ReassignDialog } from "./Dialogs";
import type { BookingDetail } from "./types";
import {
  READ_ONLY_NOTE,
  canAddNotes,
  canWriteBookings,
  cancelReasons,
  isCancellable,
  applyNote,
  isReassignable,
  slotLabel,
  statusPill,
} from "./logic";
import { useStaffUser } from "@/lib/useStaffUser";

const money = (paise: number) => formatMoney(paise / 100);
const eyebrow =
  "text-eyebrow font-semibold tracking-[0.08em] text-text-muted uppercase";

/** ADM-BKG-02/03: booking detail with timeline, people, money, gate code, audit, reassign and cancel. */
export function BookingDetailView({ id }: { id: string }) {
  const staffUser = useStaffUser();
  const role = staffUser.staff_role;
  const canWrite = canWriteBookings(role);
  const [b, setB] = useState<BookingDetail | null>(() => getBookingDetail(id));
  const [dialog, setDialog] = useState<"cancel" | "reassign" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const back = (
    <Link
      href="/bookings"
      className="mb-3 inline-flex items-center gap-1 text-body-s text-text-muted hover:text-ink"
    >
      <ChevronLeft size={16} aria-hidden />
      Bookings{b ? ` / ${b.ref}` : ""}
    </Link>
  );

  if (!b)
    return (
      <div className="flex flex-col gap-4">
        {back}
        <Panel>
          <EmptyState
            message="This booking does not exist."
            action={
              <Link href="/bookings" className={buttonClass("secondary")}>
                Back to bookings
              </Link>
            }
          />
        </Panel>
      </div>
    );

  const pill = statusPill(b.status, b.flag);
  const done = (message: string, next: BookingDetail) => {
    setB(next);
    setNotice(message);
    setDialog(null);
  };
  const reassignable = isReassignable(b.status) && !!b.worker;
  const cancellable = isCancellable(b.status);
  const canRefund = canDoMoney(role) && b.payment.upi_reference !== null;

  return (
    <div className="flex flex-col gap-4">
      <div>
        {back}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-page-title font-bold">{b.ref}</h1>
            <Pill tone={pill.tone}>{pill.label}</Pill>
            <span className="text-text-muted">
              {[
                b.category.name,
                b.title !== b.category.name ? b.title : null,
                slotLabel(b.slot_start),
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </div>
          <SampleDataPill />
        </div>
      </div>

      {notice && <Banner tone="success">{notice}</Banner>}
      {!canWrite && (
        <Banner tone="neutral">
          {READ_ONLY_NOTE} You can read everything and add notes.
        </Banner>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <Panel title="Timeline">
            <ol className="flex flex-col gap-3.5 p-4">
              {b.events.map((e, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span
                    aria-hidden
                    className={cn(
                      "mt-1.5 size-3 shrink-0 rounded-full",
                      e.state === "done" && "bg-leaf",
                      e.state === "current" && "bg-marigold",
                      e.state === "upcoming" && "bg-line",
                    )}
                  />
                  <div className="flex flex-1 flex-wrap justify-between gap-3">
                    <span
                      className={
                        e.state === "upcoming" ? "text-text-muted" : undefined
                      }
                    >
                      <b>{e.label}</b>
                      {e.detail &&
                        ` ${e.state === "done" || e.state === "current" ? "· " : ""}${e.detail}`}
                    </span>
                    <span className="text-body-s text-text-muted">
                      {e.at
                        ? `${formatDate(e.at)} · ${formatTime(e.at)}`
                        : "Expected later"}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          </Panel>

          {b.materials && (
            <Panel
              title="Materials bill"
              actions={
                <Pill
                  tone={
                    b.materials.status === "disputed" ? "danger" : "warning"
                  }
                >
                  {b.materials.status === "disputed"
                    ? "Disputed"
                    : "Waiting for customer"}
                </Pill>
              }
            >
              <div className="flex flex-wrap gap-4 p-4">
                <div
                  role="img"
                  aria-label="Photo of the shop bill uploaded by the worker"
                  className="grid h-36 w-44 place-items-center rounded-button bg-indigo-soft text-center text-small text-text-muted"
                >
                  Bill photo
                  <br />
                  {b.materials.shop}
                </div>
                <div className="flex min-w-60 flex-1 flex-col gap-2">
                  {b.materials.items.map((m) => (
                    <div key={m.name} className="flex justify-between">
                      <span>{m.name}</span>
                      <span className="tabular-nums">
                        {money(m.price_paise)}
                      </span>
                    </div>
                  ))}
                  <div className="flex justify-between border-t border-line pt-2 font-bold">
                    <span>Total at cost</span>
                    <span className="tabular-nums">
                      {money(b.materials.total_paise)}
                    </span>
                  </div>
                  <span className="text-small text-text-muted">
                    {b.materials.note}
                  </span>
                </div>
              </div>
            </Panel>
          )}

          <Panel title="Payment">
            <div className="grid grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] gap-3 p-4">
              <Fact label="Job amount" value={money(b.payment.job_paise)} big />
              <Fact
                label="Materials"
                value={money(b.payment.materials_paise)}
                big
              />
              <Fact
                label="Tip (100% to worker)"
                value={money(b.payment.tip_paise)}
                big
              />
              <Fact
                label="UPI reference"
                value={b.payment.upi_reference ?? "Not paid yet"}
              />
              <div className="flex flex-col">
                <span className="text-small text-text-muted">
                  Worker payout
                </span>
                <span>
                  <Pill
                    tone={
                      b.payment.payout_status === "failed"
                        ? "danger"
                        : b.payment.payout_status === "sent"
                          ? "success"
                          : "neutral"
                    }
                  >
                    {
                      {
                        queued: "Queued · after payment",
                        sent: "Sent",
                        failed: "Failed",
                        none: "None",
                      }[b.payment.payout_status]
                    }
                  </Pill>
                </span>
              </div>
              <Fact
                label="Platform fee"
                value={`${b.payment.platform_fee_pct}% of job amount`}
              />
              {b.payment.refunded_paise > 0 && (
                <Fact
                  label="Refunded"
                  value={money(b.payment.refunded_paise)}
                />
              )}
            </div>
          </Panel>

          {b.cancellation && (
            <Panel title="Cancellation">
              <div className="flex flex-col gap-1 p-4 text-body-s">
                <span>
                  <b>
                    {
                      cancelReasons.find(
                        (r) => r.value === b.cancellation!.reason_code,
                      )?.label
                    }
                  </b>{" "}
                  by {b.cancellation.canceled_by} ·{" "}
                  {formatDateTime(b.cancellation.at)}
                </span>
                {b.cancellation.note && (
                  <span className="text-text-muted">{b.cancellation.note}</span>
                )}
                <span className="text-text-muted">
                  Cancellation fee: {money(b.cancellation.fee_paise)}
                </span>
              </div>
            </Panel>
          )}

          <Panel title="Audit trail">
            <ul className="flex flex-col divide-y divide-line">
              {b.audit.map((a) => (
                <li
                  key={a.id}
                  className="flex flex-wrap justify-between gap-2 px-4 py-2.5 text-body-s"
                >
                  <span>
                    <b>{a.actor}</b> · {a.action}
                  </span>
                  <span className="text-text-muted">
                    {formatDateTime(a.at)}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <Panel className="flex flex-col gap-1.5 p-4">
            <span className={eyebrow}>Customer</span>
            <span className="text-body-l font-bold">{b.customer.name}</span>
            <span>{maskPhone(b.customer.phone)} · calls are masked</span>
            <span className="text-text-muted">{b.customer.address}</span>
            <span className="text-body-s text-text-muted">
              {b.customer.bookings_count} bookings · customer since{" "}
              {new Intl.DateTimeFormat("en-IN", {
                month: "short",
                year: "numeric",
                timeZone: "Asia/Kolkata",
              }).format(new Date(b.customer.since))}
            </span>
          </Panel>

          <Panel className="flex flex-col gap-1.5 p-4">
            <span className={eyebrow}>Worker</span>
            {b.worker ? (
              <>
                <div className="flex items-center gap-3">
                  <div
                    aria-hidden
                    className="grid size-12 place-items-center rounded-full bg-indigo-soft font-bold"
                  >
                    {initials(b.worker.name)}
                  </div>
                  <div className="flex flex-col">
                    <span className="text-body-l font-bold">
                      {b.worker.name}
                    </span>
                    <span className="text-body-s text-text-muted">
                      {b.worker.trade} · {b.worker.rating?.toFixed(1)} ·{" "}
                      {b.worker.jobs} jobs
                    </span>
                  </div>
                </div>
                <span className="text-body-s text-text-muted">
                  {b.worker.police_verified
                    ? "Police verified"
                    : "Police pending"}{" "}
                  · {b.worker.tier.toLowerCase()} tier · payout to{" "}
                  {b.worker.upi_masked}
                </span>
              </>
            ) : (
              <span className="text-text-muted">
                No worker yet. Dispatch is still matching.
              </span>
            )}
          </Panel>

          {b.gate_code && (
            <section className="flex items-center justify-between rounded-panel bg-ink p-4 text-white">
              <div className="flex flex-col">
                <span className="text-small text-on-dark-muted">Gate code</span>
                <span className="font-display text-display-l font-extrabold tracking-[0.12em]">
                  {b.gate_code.code}
                </span>
              </div>
              <span className="text-small font-semibold text-on-dark-marigold">
                Sent on {b.gate_code.channel} {formatTime(b.gate_code.sent_at)}
              </span>
            </section>
          )}

          <Panel
            title="Actions"
            className=""
            bodyClassName="flex flex-col gap-2.5 p-4"
          >
            {canWrite ? (
              <Button
                size="main"
                disabled={!reassignable}
                onClick={() => setDialog("reassign")}
              >
                {reassignable
                  ? "Reassign worker"
                  : "Reassign worker (needs an assigned worker)"}
              </Button>
            ) : (
              <Button size="main" disabled>
                Reassign worker (
                {READ_ONLY_NOTE.toLowerCase().replace(/\.$/, "")})
              </Button>
            )}
            <div className="flex flex-wrap gap-2.5">
              <a
                href={`tel:${b.customer.phone}`}
                className={buttonClass("secondary", "main", "flex-1 basis-32")}
              >
                Call customer
              </a>
              {b.worker ? (
                <a
                  href={`tel:${b.worker.phone}`}
                  className={buttonClass(
                    "secondary",
                    "main",
                    "flex-1 basis-32",
                  )}
                >
                  Call worker
                </a>
              ) : (
                <Button
                  variant="secondary"
                  size="main"
                  disabled
                  className="flex-1 basis-32"
                >
                  Call worker
                </Button>
              )}
            </div>
            {canRefund && (
              <Link
                href={`/payments?refund=${b.ref}`}
                className={buttonClass("secondary", "main")}
              >
                Issue refund
              </Link>
            )}
            <Button
              variant="destructive"
              size="main"
              disabled={!canWrite || !cancellable}
              onClick={() => setDialog("cancel")}
            >
              {!canWrite
                ? "Cancel booking (read-only role)"
                : cancellable
                  ? "Cancel booking"
                  : "Cancel booking (already finished)"}
            </Button>
          </Panel>

          <Notes booking={b} canAdd={canAddNotes(role)} onSaved={setB} />
        </div>
      </div>

      {dialog === "cancel" && (
        <CancelBookingDialog
          booking={b}
          onClose={() => setDialog(null)}
          onDone={done}
        />
      )}
      {dialog === "reassign" && (
        <ReassignDialog
          booking={b}
          onClose={() => setDialog(null)}
          onDone={done}
        />
      )}
    </div>
  );
}

function Fact({
  label,
  value,
  big,
}: {
  label: string;
  value: string;
  big?: boolean;
}) {
  return (
    <div className="flex flex-col">
      <span className="text-small text-text-muted">{label}</span>
      <span
        className={
          big
            ? "font-display text-screen-title font-bold tabular-nums"
            : "font-semibold"
        }
      >
        {value}
      </span>
    </div>
  );
}

function Notes({
  booking,
  canAdd,
  onSaved,
}: {
  booking: BookingDetail;
  canAdd: boolean;
  onSaved: (b: BookingDetail) => void;
}) {
  const [text, setText] = useState("");
  function save() {
    onSaved(applyNote(booking, text.trim()));
    setText("");
  }
  return (
    <Panel title="Internal notes" bodyClassName="flex flex-col gap-2.5 p-4">
      {booking.notes.length === 0 && (
        <span className="text-body-s text-text-muted">No notes yet.</span>
      )}
      {booking.notes.map((n) => (
        <div
          key={n.id}
          className="flex flex-col gap-0.5 rounded-button bg-page px-3 py-2.5 text-body-s"
        >
          <span>{n.body}</span>
          <span className="text-eyebrow text-text-muted">
            {n.author} · {formatDateTime(n.at)}
          </span>
        </div>
      ))}
      {canAdd && (
        <>
          <label htmlFor="note" className={eyebrow}>
            Add a note
          </label>
          <textarea
            id="note"
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Visible to staff only"
            className="resize-none rounded-button border border-line px-3 py-2.5"
          />
          <Button
            variant="secondary"
            className="self-start"
            disabled={!text.trim()}
            onClick={save}
          >
            Save note
          </Button>
        </>
      )}
    </Panel>
  );
}
