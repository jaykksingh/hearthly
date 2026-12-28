"use client";

import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { SearchX } from "lucide-react";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import {
  FilterField,
  SearchField,
  fieldClass,
} from "@/components/ui/FilterBar";
import { KpiRow, KpiTile } from "@/components/ui/KpiTile";
import { Pager } from "@/components/ui/Pager";
import { Panel } from "@/components/ui/Panel";
import { Pill, SampleDataPill } from "@/components/ui/Pill";
import { cn } from "@/components/ui/cn";
import { DEMO_NOW } from "@/lib/demo-user";
import { downloadText } from "@/features/bookings/logic";
import { seedPayouts } from "@/features/payouts/data";
import { formatDateTime, formatTime } from "@/lib/format";
import {
  PAYMENT_KPIS,
  PAYMENT_ROWS,
  paymentDetailOf,
  seedAutopay,
  seedRefunds,
} from "./data";
import {
  ApproveRefundDialog,
  IssueRefundDialog,
  RejectRefundDialog,
} from "./RefundDialogs";
import {
  buildReconciliation,
  decideRefund,
  filterPayments,
  methodLabel,
  newRefund,
  paymentStatus,
  reconciliationCsv,
  refundDecision,
  rupees,
  type PaymentFilter,
} from "./logic";
import type {
  AutopayFailure,
  PaymentDetail,
  PaymentRow,
  RefundRow,
} from "./types";
import { useStaffUser } from "@/lib/useStaffUser";

const PAGE_SIZE = 10;
const filters = [
  { id: "", label: "All" },
  { id: "upi", label: "UPI" },
  { id: "autopay", label: "AutoPay" },
  { id: "pending", label: "Pending" },
] as const;

const todayIst = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(
    DEMO_NOW,
  );

/** ADM-FIN-02..04: payments list and detail, refund issue and approval, reconciliation export. */
export function PaymentsDesk() {
  const staffUser = useStaffUser();
  const prefill = useSearchParams().get("refund") ?? "";
  const [filter, setFilter] = useState<PaymentFilter>("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const [refunds, setRefunds] = useState<RefundRow[]>(seedRefunds);
  const [autopay, setAutopay] = useState<AutopayFailure[]>(seedAutopay);
  const [issue, setIssue] = useState<string | null>(prefill || null);
  const [approve, setApprove] = useState<RefundRow | null>(null);
  const [reject, setReject] = useState<RefundRow | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [date, setDate] = useState(todayIst);
  const staffId = staffUser.id;

  const filtered = useMemo(
    () => filterPayments(PAYMENT_ROWS, filter, q),
    [filter, q],
  );
  const items = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const detail = selected ? paymentDetailOf(selected, refunds) : null;
  const waiting = refunds.filter((r) => r.status === "pending_approval");
  const k = {
    ...PAYMENT_KPIS,
    refunds_waiting: waiting.length,
    refunds_waiting_paise: waiting.reduce((a, r) => a + r.amount_paise, 0),
  };

  function exportCsv() {
    const rows = buildReconciliation(refunds, seedPayouts());
    downloadText(`reconciliation-${date}.csv`, reconciliationCsv(rows));
    setNotice(`Reconciliation for ${date} downloaded (${rows.length} rows).`);
  }

  function notify(a: AutopayFailure) {
    setAutopay((l) =>
      l.map((x) =>
        x.id === a.id
          ? { ...x, notified_at: new Date(DEMO_NOW).toISOString() }
          : x,
      ),
    );
    setNotice(`${a.customer_name} was sent a message.`);
  }

  const columns: Column<PaymentRow>[] = [
    {
      key: "booking",
      header: "Booking",
      cell: (r) => (
        <span className="flex flex-col text-left">
          <span className="font-semibold">{r.booking_ref}</span>
          <span className="text-small text-text-muted">{r.title}</span>
        </span>
      ),
    },
    { key: "customer", header: "Customer", cell: (r) => r.customer.name },
    { key: "method", header: "Method", cell: (r) => methodLabel[r.method] },
    {
      key: "amount",
      header: "Amount",
      numeric: true,
      cell: (r) => rupees(r.amount_paise),
    },
    {
      key: "tip",
      header: "Tip",
      numeric: true,
      cell: (r) => (r.tip_paise ? rupees(r.tip_paise) : "None"),
    },
    {
      key: "status",
      header: "Status",
      cell: (r) => (
        <Pill tone={paymentStatus[r.status].tone}>
          {paymentStatus[r.status].label}
        </Pill>
      ),
    },
  ];

  const pending = waiting;
  const decided = refunds.filter((r) => r.status !== "pending_approval");

  return (
    <div className="flex flex-col gap-5">
      <div className="-mt-3 flex flex-wrap items-end justify-between gap-3">
        <SampleDataPill />
        <div className="flex flex-wrap items-end gap-2.5">
          <FilterField label="Reconciliation date" htmlFor="rc-date">
            <input
              id="rc-date"
              type="date"
              value={date}
              max={todayIst()}
              onChange={(e) => setDate(e.target.value)}
              className={fieldClass}
            />
          </FilterField>
          <Button variant="secondary" disabled={!date} onClick={exportCsv}>
            Export reconciliation CSV
          </Button>
          <Button onClick={() => setIssue("")}>Issue refund</Button>
        </div>
      </div>
      {notice && <Banner tone="success">{notice}</Banner>}

      {
        <KpiRow>
          <KpiTile
            label="UPI collected today"
            value={rupees(k.upi_paise)}
            footnote={`${k.upi_count} payments`}
            tone="good"
          />
          <KpiTile
            label="AutoPay mandates debited"
            value={rupees(k.autopay_paise)}
            footnote={`${k.autopay_debited} of ${k.autopay_mandates} mandates`}
            tone="watch"
          />
          <KpiTile
            label="Pending customer payments"
            value={rupees(k.pending_paise)}
            footnote={`${k.pending_count} jobs awaiting payment`}
            tone="watch"
          />
          <KpiTile
            label="Refunds waiting"
            value={k.refunds_waiting}
            footnote={`${rupees(k.refunds_waiting_paise)} in total`}
            tone={k.refunds_waiting ? "bad" : "neutral"}
          />
        </KpiRow>
      }

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <SearchField
              id="pay-search"
              value={q}
              onChange={(v) => {
                setQ(v);
                setPage(1);
              }}
              placeholder="Booking, customer or phone"
            />
            <div
              role="group"
              aria-label="Payment filter"
              className="flex gap-2"
            >
              {filters.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={filter === f.id}
                  onClick={() => {
                    setFilter(f.id);
                    setPage(1);
                  }}
                  className={cn(
                    "min-h-10 rounded-pill px-3.5 font-semibold",
                    filter === f.id
                      ? "bg-ink text-white"
                      : "border border-line bg-surface text-ink",
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
          <DataTable
            title="Payments today"
            columns={columns}
            rows={items}
            getRowId={(r) => r.id}
            selectedId={selected}
            onRowClick={(r) => setSelected(r.id)}
            rowLabel={(r) => `Open payment for ${r.booking_ref}`}
            emptyIcon={SearchX}
            emptyMessage="No payments match."
            footer={
              filtered.length > 0 ? (
                <Pager
                  page={page}
                  pageSize={PAGE_SIZE}
                  total={filtered.length}
                  onPage={setPage}
                />
              ) : undefined
            }
          />
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <Panel title="Payment detail">
            {!selected ? (
              <p className="p-4 text-body-s text-text-muted">
                Select a payment to see the split, UPI reference and refunds.
              </p>
            ) : !detail ? (
              <p className="p-4 text-body-s text-text-muted">
                Payment not found.
              </p>
            ) : (
              <PaymentDetailBody
                p={detail}
                onRefund={() => setIssue(detail.booking_ref)}
              />
            )}
          </Panel>
        </div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel title={`Refunds queue · ${pending.length}`}>
          {pending.length === 0 && decided.length === 0 ? (
            <p className="p-4 text-body-s text-text-muted">
              No refunds waiting. Raised refunds show here until a second person
              decides.
            </p>
          ) : (
            <ul>
              {[...pending, ...decided].map((r) => {
                const dec = refundDecision(r, staffId);
                return (
                  <li
                    key={r.id}
                    className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3 first:border-t-0"
                  >
                    <div className="flex min-w-52 flex-1 flex-col leading-snug">
                      <span className="font-semibold">
                        {rupees(r.amount_paise)} · {r.title} {r.booking_ref} ·{" "}
                        {r.customer_name}
                      </span>
                      <span className="text-body-s text-text-muted">
                        {r.reason}
                      </span>
                      <span className="text-small text-text-muted">
                        Raised by {r.requested_by.name} ·{" "}
                        {formatTime(r.requested_at)}
                        {r.decided_by &&
                          ` · ${r.status === "approved" ? "approved" : "rejected"} by ${r.decided_by.name}`}
                      </span>
                    </div>
                    {r.status === "pending_approval" ? (
                      <div className="flex gap-2">
                        <Button
                          disabled={!dec.canDecide}
                          onClick={() => setApprove(r)}
                        >
                          {dec.canDecide
                            ? "Approve"
                            : `Approve (${dec.reason})`}
                        </Button>
                        <Button
                          variant="destructive"
                          disabled={!dec.canDecide}
                          onClick={() => setReject(r)}
                        >
                          Reject
                        </Button>
                      </div>
                    ) : (
                      <Pill
                        tone={r.status === "approved" ? "success" : "danger"}
                      >
                        {r.status === "approved" ? "Approved" : "Rejected"}
                      </Pill>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel title={`AutoPay mandate failures · ${autopay.length}`}>
          {autopay.length === 0 ? (
            <p className="p-4 text-body-s text-text-muted">
              No failed mandates today.
            </p>
          ) : (
            <ul>
              {autopay.map((a) => (
                <li
                  key={a.id}
                  className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3 first:border-t-0"
                >
                  <div className="flex min-w-48 flex-1 flex-col leading-snug">
                    <span className="font-semibold">
                      {a.customer_name} · {a.amount_label}
                    </span>
                    <span className="text-body-s text-text-muted">
                      {a.reason}
                    </span>
                  </div>
                  {a.notified_at ? (
                    <Pill tone="success">Sent {formatTime(a.notified_at)}</Pill>
                  ) : (
                    <Button
                      variant={
                        a.action === "send_payment_link"
                          ? "primary"
                          : "secondary"
                      }
                      onClick={() => notify(a)}
                    >
                      {a.action === "send_payment_link"
                        ? "Send payment link"
                        : "Ask to set up again"}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {issue !== null && (
        <IssueRefundDialog
          initialRef={issue}
          refunds={refunds}
          onClose={() => setIssue(null)}
          onSubmit={(a) => {
            const r = newRefund(refunds, a);
            if ("error" in r) return r.error;
            setRefunds((l) => [r.refund, ...l]);
            setIssue(null);
            setNotice(
              `Refund of ${rupees(r.refund.amount_paise)} sent for approval.`,
            );
            return null;
          }}
        />
      )}
      {approve && (
        <ApproveRefundDialog
          refund={approve}
          onClose={() => setApprove(null)}
          onConfirm={() => {
            setRefunds((l) => decideRefund(l, approve.id, "approve", ""));
            setNotice(`Refund of ${rupees(approve.amount_paise)} approved.`);
            setApprove(null);
          }}
        />
      )}
      {reject && (
        <RejectRefundDialog
          refund={reject}
          onClose={() => setReject(null)}
          onConfirm={(reason) => {
            setRefunds((l) => decideRefund(l, reject.id, "reject", reason));
            setNotice("Refund rejected.");
            setReject(null);
          }}
        />
      )}
    </div>
  );
}

function PaymentDetailBody({
  p,
  onRefund,
}: {
  p: PaymentDetail;
  onRefund: () => void;
}) {
  const st = paymentStatus[p.status];
  const refundable = p.paid_at !== null && p.amount_paise > p.refunded_paise;
  return (
    <div className="flex flex-col gap-3 p-4 text-body-s">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-body-l font-bold">
          {p.booking_ref} · {p.title}
        </span>
        <Pill tone={st.tone}>{st.label}</Pill>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
        <Row k="Customer" v={p.customer.name} />
        <Row k="Method" v={methodLabel[p.method]} />
        <Row k="Job amount" v={rupees(p.job_paise)} />
        <Row k="Materials" v={rupees(p.materials_paise)} />
        <Row k="Tip (to worker)" v={rupees(p.tip_paise)} />
        <Row k="Platform fee" v={rupees(p.platform_fee_paise)} />
        <Row k="Worker payout" v={rupees(p.worker_payout_paise)} />
        <Row k="Refunded" v={rupees(p.refunded_paise)} />
        <Row k="UPI reference" v={p.upi_reference ?? "Not paid yet"} />
        <Row
          k="Paid at"
          v={p.paid_at ? formatDateTime(p.paid_at) : "Not paid yet"}
        />
      </dl>
      <ol className="flex flex-col gap-1 border-t border-line pt-2">
        {p.events.map((e, i) => (
          <li key={i} className="flex justify-between gap-2">
            <span>{e.label}</span>
            <span className="text-text-muted">{formatTime(e.at)}</span>
          </li>
        ))}
      </ol>
      <Button
        variant="secondary"
        className="self-start"
        disabled={!refundable}
        onClick={onRefund}
      >
        {refundable ? "Issue refund" : "Issue refund (nothing left to refund)"}
      </Button>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex flex-col">
      <dt className="text-small text-text-muted">{k}</dt>
      <dd className="font-semibold tabular-nums">{v}</dd>
    </div>
  );
}
