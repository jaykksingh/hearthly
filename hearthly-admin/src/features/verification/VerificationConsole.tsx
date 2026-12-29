"use client";

import { useEffect, useState } from "react";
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
import { SkeletonRows } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { Users } from "lucide-react";
import { formatDate, formatWaiting, initials, maskPhone } from "@/lib/format";
import {
  apiErrorMessage,
  useApproveWorkerMutation,
  useChasePoliceMutation,
  useGetVerificationQuery,
  useListVerificationQuery,
  useRejectWorkerMutation,
  useRequestDocumentMutation,
  useUpdateChecksMutation,
} from "@/store/api";
import { DocumentDialog, RejectDialog, documentOptions } from "./Dialogs";
import {
  buildCheckRows,
  checkStatusPill,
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

/** The worker is fixed when the dialog opens, so a list refresh cannot change who it is for. */
interface OpenDialog {
  kind: "reject" | "document";
  id: string;
  name: string;
}
type Dialog = OpenDialog | null;
type Notice = { tone: "success" | "danger"; text: string };

/** The value once it has stopped changing (one request per search, not per key). */
function useDebounced(value: string, ms: number) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return settled;
}

/**
 * ADM-VER-01..04: the queue (GET /admin/verification, searched and paged by the API), the
 * checks panel and the actions. Decisions drop the worker from the list at once and come
 * back if the API refuses.
 */
export function VerificationConsole() {
  const [status, setStatus] = useState<QueueStatus | "">("");
  const [search, setSearch] = useState("");
  const q = useDebounced(search.trim(), 300);
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const list = useListVerificationQuery({
    status,
    q,
    page,
    page_size: PAGE_SIZE,
  });
  const items = list.data?.items ?? [];
  const total = list.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  // The last worker on the last page was decided: show the page before it.
  if (list.isSuccess && !list.isFetching && page > pages) setPage(pages);

  const activeId =
    selectedId && items.some((i) => i.user_id === selectedId)
      ? selectedId
      : (items[0]?.user_id ?? null);
  const active = items.find((i) => i.user_id === activeId);
  const detailQuery = useGetVerificationQuery(activeId ?? "", {
    skip: !activeId,
    // Someone else may have changed it since it was last opened.
    refetchOnMountOrArgChange: true,
  });
  // `currentData`: never the previous worker's checks while the next one loads.
  const detail = detailQuery.currentData;

  const [approveWorker, approving] = useApproveWorkerMutation();
  const [rejectWorker, rejecting] = useRejectWorkerMutation();
  const [askDocument, asking] = useRequestDocumentMutation();
  const [chase, chasing] = useChasePoliceMutation();
  const [updateChecks, updating] = useUpdateChecksMutation();
  const busy = approving.isLoading || chasing.isLoading || updating.isLoading;

  /** Runs an action and says how it went. False when the API refused. */
  async function run(action: Promise<unknown>, done: string) {
    setNotice(null);
    try {
      await action;
      setNotice({ tone: "success", text: done });
      return true;
    } catch (e) {
      setNotice({ tone: "danger", text: apiErrorMessage(e) });
      // Often a colleague was faster: show the current state.
      void list.refetch();
      if (activeId) void detailQuery.refetch();
      return false;
    }
  }

  function approve(d: VerificationDetail) {
    const name = d.partner.full_name;
    void run(
      approveWorker(d.partner.user_id).unwrap(),
      d.checks.skill_test === "passed"
        ? `${name} approved.`
        : `${name} approved for helper jobs only until the skill test passes.`,
    );
  }

  function chasePolice(d: VerificationDetail) {
    void run(
      chase(d.partner.user_id).unwrap(),
      `Police verification chased for ${d.partner.full_name}.`,
    );
  }

  function setCheck(
    d: VerificationDetail,
    key: "police" | "skill_test",
    value: CheckStatus,
  ) {
    void run(
      updateChecks({
        id: d.partner.user_id,
        checks: { [key]: value },
      }).unwrap(),
      "Check updated.",
    );
  }

  // The dialogs keep what was typed and show the error themselves.
  const openDialog = (kind: "reject" | "document", d: VerificationDetail) => {
    rejecting.reset();
    asking.reset();
    setNotice(null);
    setDialog({ kind, id: d.partner.user_id, name: d.partner.full_name });
  };

  async function reject({ id, name }: OpenDialog, reason: string) {
    try {
      await rejectWorker({ id, reason }).unwrap();
    } catch {
      return;
    }
    setDialog(null);
    setNotice({
      tone: "success",
      text: `${name} rejected. The reason is sent by SMS and shown in the app.`,
    });
  }

  async function requestDocument(
    { id, name }: OpenDialog,
    document: DocumentKind,
    note?: string,
  ) {
    try {
      await askDocument({ id, document, note }).unwrap();
    } catch {
      return;
    }
    setDialog(null);
    const label = documentOptions.find((o) => o.value === document)?.label;
    setNotice({
      tone: "success",
      text: `Asked ${name} for: ${label ?? document}.`,
    });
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
      cell: (r) => formatWaiting(r.waiting_since, new Date()),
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

      {notice && <Banner tone={notice.tone}>{notice.text}</Banner>}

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
          loading={list.isLoading || (list.isFetching && items.length === 0)}
          error={
            list.isError && !list.isFetching
              ? apiErrorMessage(list.error)
              : null
          }
          onRetry={() => void list.refetch()}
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
            error={
              !detail && detailQuery.isError
                ? apiErrorMessage(detailQuery.error)
                : null
            }
            onRetry={() => void detailQuery.refetch()}
            busy={busy}
            approving={approving.isLoading}
            onApprove={approve}
            onChase={chasePolice}
            onReject={(d) => openDialog("reject", d)}
            onDocument={(d) => openDialog("document", d)}
            onSetCheck={setCheck}
          />
        </Panel>
      </div>

      {dialog?.kind === "reject" && (
        <RejectDialog
          name={dialog.name}
          pending={rejecting.isLoading}
          error={rejecting.error ? apiErrorMessage(rejecting.error) : null}
          onCancel={() => setDialog(null)}
          onConfirm={(reason) => void reject(dialog, reason)}
        />
      )}
      {dialog?.kind === "document" && (
        <DocumentDialog
          name={dialog.name}
          pending={asking.isLoading}
          error={asking.error ? apiErrorMessage(asking.error) : null}
          onCancel={() => setDialog(null)}
          onConfirm={(doc, note) => void requestDocument(dialog, doc, note)}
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
  error,
  onRetry,
  busy,
  approving,
  onApprove,
  onChase,
  onReject,
  onDocument,
  onSetCheck,
}: {
  hasActive: boolean;
  detail?: VerificationDetail;
  error: string | null;
  onRetry: () => void;
  /** An action is running: the others wait for it. */
  busy: boolean;
  approving: boolean;
  onApprove: (d: VerificationDetail) => void;
  onChase: (d: VerificationDetail) => void;
  onReject: (d: VerificationDetail) => void;
  onDocument: (d: VerificationDetail) => void;
  onSetCheck: (
    d: VerificationDetail,
    key: "police" | "skill_test",
    value: CheckStatus,
  ) => void;
}) {
  if (!hasActive) {
    return (
      <EmptyState icon={Users} message="Select a worker to see their checks." />
    );
  }
  if (error) {
    return (
      <div className="p-4">
        <Banner tone="danger" onRetry={onRetry}>
          {error}
        </Banner>
      </div>
    );
  }
  if (!detail) return <SkeletonRows />;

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
                          disabled={busy}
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
          disabled={!detail.can_approve || busy}
          loading={approving}
          onClick={() => onApprove(detail)}
        >
          {detail.can_approve ? "Approve" : `Approve (${blocked})`}
        </Button>
        <Button
          size="main"
          variant="secondary"
          disabled={busy}
          onClick={() => onChase(detail)}
        >
          <Icon name="call" size="rowS" />
          Chase police verification
        </Button>
        <Button
          size="main"
          variant="secondary"
          disabled={busy}
          onClick={() => onDocument(detail)}
        >
          Ask for a document
        </Button>
        <Button
          size="main"
          variant="destructive"
          disabled={busy}
          onClick={() => onReject(detail)}
        >
          Reject
        </Button>
      </div>
    </div>
  );
}
