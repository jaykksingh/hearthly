"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import {
  FilterBar,
  SearchField,
  SelectField,
  fieldClass,
} from "@/components/ui/FilterBar";
import { Panel } from "@/components/ui/Panel";
import { Pill } from "@/components/ui/Pill";
import { EmptyState } from "@/components/ui/EmptyState";
import { Users } from "lucide-react";
import { DEMO_NOW } from "@/lib/demo-user";
import { formatDate, formatWaiting, initials, maskPhone } from "@/lib/format";
import { verificationDetails, verificationQueue } from "./data";
import { DocumentDialog, RejectDialog, documentOptions } from "./Dialogs";
import {
  buildCheckRows,
  checkStatusPill,
  deriveQueueStatus,
  queueStatusOptions,
  queueStatusPill,
  tradeLabel,
} from "./status";
import type {
  CheckStatus,
  DocumentKind,
  QueueStatus,
  VerificationChecks,
  VerificationDetail,
  VerificationListItem,
} from "./types";

const PAGE_SIZE = 20;

type Dialog = null | "reject" | "document";

/** ADM-VER-01..04: queue, checks panel and actions, on static dummy data. */
export function VerificationConsole() {
  const [rows, setRows] = useState<VerificationListItem[]>(verificationQueue);
  const [details, setDetails] =
    useState<Record<string, VerificationDetail>>(verificationDetails);
  const [status, setStatus] = useState<QueueStatus | "">("");
  const [search, setSearch] = useState("");
  const q = search.trim().toLowerCase();
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const filteredRows = rows.filter(
    (r) =>
      (!status || r.queue_status === status) &&
      (!q || r.full_name.toLowerCase().includes(q) || r.phone.includes(q)),
  );
  const total = filteredRows.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const items = filteredRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const activeId =
    selectedId && items.some((i) => i.user_id === selectedId)
      ? selectedId
      : (items[0]?.user_id ?? null);
  const active = items.find((i) => i.user_id === activeId);
  const detail = activeId ? details[activeId] : undefined;

  const removeFromList = (id: string) =>
    setRows((rs) => rs.filter((r) => r.user_id !== id));

  function approve(d: VerificationDetail) {
    removeFromList(d.partner.user_id);
    const name = d.partner.full_name;
    setNotice(
      d.checks.skill_test === "passed"
        ? `${name} approved.`
        : `${name} approved for helper jobs only until the skill test passes.`,
    );
  }

  function reject(d: VerificationDetail) {
    setDialog(null);
    removeFromList(d.partner.user_id);
    setNotice(`${d.partner.full_name} rejected. The reason was sent by SMS.`);
  }

  function requestDocument(d: VerificationDetail, document: DocumentKind) {
    setDialog(null);
    setNotice(
      `Asked ${d.partner.full_name} for: ${documentOptions.find((o) => o.value === document)?.label ?? document}.`,
    );
  }

  function chasePolice(d: VerificationDetail) {
    setNotice(`Police verification chased for ${d.partner.full_name}.`);
  }

  function setCheck(
    d: VerificationDetail,
    key: "police" | "skill_test",
    value: CheckStatus,
  ) {
    const id = d.partner.user_id;
    const next = { ...d.checks, [key]: value };
    setDetails((all) => ({
      ...all,
      [id]: {
        ...d,
        checks: next,
        can_approve: next.police === "passed",
        approve_blocked_reason:
          next.police === "passed"
            ? undefined
            : "waiting for police verification",
      },
    }));
    setRows((rs) =>
      rs.map((r) =>
        r.user_id === id
          ? {
              ...r,
              checks: next,
              queue_status: deriveQueueStatus({
                upi_status: next.upi_name,
                police_status: next.police,
                skill_test_status: next.skill_test,
              }),
            }
          : r,
      ),
    );
    setNotice("Check updated.");
  }

  const columns: Column<VerificationListItem>[] = [
    {
      key: "worker",
      header: "Worker",
      cell: (r) => (
        <span className="flex flex-col leading-snug">
          <span className="font-semibold">{r.full_name}</span>
          <span className="text-small text-text-muted">
            {tradeLabel[r.trade]} · submitted {formatDate(r.waiting_since)}
          </span>
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (r) => {
        const p = queueStatusPill[r.queue_status];
        return <Pill tone={p.tone}>{p.label}</Pill>;
      },
    },
    {
      key: "checks",
      header: "Checks",
      cell: (r) => <CheckDots checks={r.checks} />,
    },
    {
      key: "waiting",
      header: "Waiting",
      numeric: true,
      cell: (r) => formatWaiting(r.waiting_since, new Date(DEMO_NOW)),
    },
  ];

  const filtered = status !== "" || q !== "";

  return (
    <div className="flex flex-col gap-5">
      <FilterBar aria-label="Filter the queue">
        <SelectField
          label="Status"
          id="ver-status"
          value={status}
          onChange={(v) => {
            setStatus(v as QueueStatus | "");
            setPage(1);
          }}
          options={queueStatusOptions}
        />
        <SearchField
          id="ver-search"
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Name or phone"
        />
      </FilterBar>

      {notice && <Banner tone="success">{notice}</Banner>}

      <div className="flex flex-wrap items-start gap-4">
        <DataTable
          className="flex-[1_1_17.5rem]"
          title={`Waiting · ${total}`}
          columns={columns}
          rows={items}
          getRowId={(r) => r.user_id}
          selectedId={activeId}
          onRowClick={(r) => {
            setSelectedId(r.user_id);
            setNotice(null);
          }}
          rowLabel={(r) => `Open ${r.full_name}`}
          emptyIcon={Users}
          emptyMessage={
            filtered
              ? "No workers match these filters."
              : "No workers are waiting for verification."
          }
          emptyAction={
            filtered ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setStatus("");
                  setSearch("");
                }}
              >
                Clear filters
              </Button>
            ) : undefined
          }
          footer={
            total > PAGE_SIZE ? (
              <Pager page={page} pages={pages} onPage={setPage} />
            ) : undefined
          }
        />

        <Panel
          aria-label={active?.full_name ?? "Worker details"}
          className="flex-[2_1_32.5rem]"
        >
          <DetailBody
            hasActive={!!activeId}
            detail={detail}
            onApprove={approve}
            onChase={chasePolice}
            onReject={() => setDialog("reject")}
            onDocument={() => setDialog("document")}
            onSetCheck={setCheck}
          />
        </Panel>
      </div>

      {dialog === "reject" && detail && (
        <RejectDialog
          name={detail.partner.full_name}
          onCancel={() => setDialog(null)}
          onConfirm={() => reject(detail)}
        />
      )}
      {dialog === "document" && detail && (
        <DocumentDialog
          name={detail.partner.full_name}
          onCancel={() => setDialog(null)}
          onConfirm={(doc) => requestDocument(detail, doc)}
        />
      )}
    </div>
  );
}

const dotTone: Record<CheckStatus, string> = {
  passed: "bg-leaf",
  pending: "bg-marigold",
  failed: "bg-rose",
  not_started: "bg-line",
};

/** Compact six-check indicator for the queue table; words live in the labels. */
function CheckDots({ checks }: { checks?: VerificationChecks }) {
  if (!checks) return null;
  const rows = [
    ["Phone OTP", checks.phone_otp],
    ["Aadhaar", checks.aadhaar_ekyc],
    ["Photo", checks.photo_match],
    ["UPI name", checks.upi_name],
    ["Police", checks.police],
    ["Skill test", checks.skill_test],
  ] as const;
  const summary = rows
    .map(([l, s]) => `${l}: ${checkStatusPill[s].label}`)
    .join(", ");
  return (
    <span
      role="img"
      aria-label={summary}
      title={summary}
      className="flex gap-1"
    >
      {rows.map(([l, s]) => (
        <span key={l} className={`size-2.5 rounded-pill ${dotTone[s]}`} />
      ))}
    </span>
  );
}

function Pager({
  page,
  pages,
  onPage,
}: {
  page: number;
  pages: number;
  onPage: (p: number) => void;
}) {
  return (
    <>
      <span className="text-caption text-text-muted">
        Page {page} of {pages}
      </span>
      <span className="flex gap-2">
        <Button
          variant="secondary"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          Previous
        </Button>
        <Button
          variant="secondary"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
        >
          Next
        </Button>
      </span>
    </>
  );
}

function DetailBody({
  hasActive,
  detail,
  onApprove,
  onChase,
  onReject,
  onDocument,
  onSetCheck,
}: {
  hasActive: boolean;
  detail?: VerificationDetail;
  onApprove: (d: VerificationDetail) => void;
  onChase: (d: VerificationDetail) => void;
  onReject: () => void;
  onDocument: () => void;
  onSetCheck: (
    d: VerificationDetail,
    key: "police" | "skill_test",
    value: CheckStatus,
  ) => void;
}) {
  if (!hasActive || !detail) {
    return (
      <EmptyState icon={Users} message="Select a worker to see their checks." />
    );
  }

  const { partner: p, checks } = detail;
  const rows = buildCheckRows(detail);
  const blocked =
    detail.approve_blocked_reason ?? "waiting for police verification";

  return (
    <div className="flex flex-col gap-4.5 p-5">
      <div className="flex flex-wrap items-center gap-4">
        <div
          aria-hidden
          className="grid size-18 place-items-center rounded-pill bg-indigo-soft text-screen-title font-bold"
        >
          {initials(p.full_name)}
        </div>
        <div className="flex min-w-0 flex-[1_1_16rem] flex-col leading-snug">
          <h2 className="font-display text-price font-bold">{p.full_name}</h2>
          <span className="text-text-muted">
            {tradeLabel[p.trade]} · {p.experience_years} years · {p.work_area}
          </span>
          <span className="text-text-muted">
            {maskPhone(p.phone)}
            {p.submitted_at && ` · signed up ${formatDate(p.submitted_at)}`}
          </span>
        </div>
      </div>

      <div className="overflow-x-auto rounded-control border border-line">
        <table className="w-full min-w-130 border-collapse text-left text-body-s">
          <thead>
            <tr className="bg-page text-small font-semibold text-text-muted">
              <th scope="col" className="px-3.5 py-2.5 font-semibold">
                Check
              </th>
              <th scope="col" className="px-3.5 py-2.5 font-semibold">
                Result
              </th>
              <th scope="col" className="px-3.5 py-2.5 font-semibold">
                Status
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const pill = checkStatusPill[r.status];
              return (
                <tr key={r.key} className="border-t border-line">
                  <th scope="row" className="px-3.5 py-2.5 font-semibold">
                    {r.label}
                  </th>
                  <td className="px-3.5 py-2.5">{r.result}</td>
                  <td className="px-3.5 py-2.5">
                    <span className="flex flex-wrap items-center gap-2">
                      <Pill tone={pill.tone}>{pill.label}</Pill>
                      {r.editable && (
                        <select
                          aria-label={`Set ${r.label} status`}
                          value={r.status}
                          onChange={(e) =>
                            onSetCheck(
                              detail,
                              r.editable!,
                              e.target.value as CheckStatus,
                            )
                          }
                          className={`${fieldClass} h-8 px-2 text-small`}
                        >
                          {(Object.keys(checkStatusPill) as CheckStatus[]).map(
                            (s) => (
                              <option key={s} value={s}>
                                {checkStatusPill[s].label}
                              </option>
                            ),
                          )}
                        </select>
                      )}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col gap-1 rounded-control bg-page px-3.5 py-3">
        <span className="font-bold">Approval rules</span>
        <span className="text-body-s text-text-muted">
          Police verification must pass before any home job. Until the skill
          test, the worker can take helper jobs only
          {checks.skill_test === "passed"
            ? " (the skill test has passed)."
            : "."}
        </span>
      </div>

      <div className="flex flex-wrap gap-2.5">
        <Button
          size="main"
          variant="primary"
          disabled={!detail.can_approve}
          onClick={() => onApprove(detail)}
        >
          {detail.can_approve ? "Approve" : `Approve (${blocked})`}
        </Button>
        <Button size="main" variant="secondary" onClick={() => onChase(detail)}>
          <Icon name="call" size="rowS" />
          Chase police verification
        </Button>
        <Button size="main" variant="secondary" onClick={onDocument}>
          Ask for a document
        </Button>
        <Button size="main" variant="destructive" onClick={onReject}>
          Reject
        </Button>
      </div>
    </div>
  );
}
