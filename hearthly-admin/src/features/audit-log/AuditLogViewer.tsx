"use client";

import { ScrollText } from "lucide-react";
import { useState } from "react";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import {
  FilterBar,
  FilterField,
  fieldClass,
  SelectField,
} from "@/components/ui/FilterBar";
import { Pill } from "@/components/ui/Pill";
import { downloadCsv } from "@/features/control/csv";
import { Drawer } from "@/features/control/Drawer";
import { Pager } from "@/features/control/Pager";
import { can } from "@/lib/access";
import { formatDateTime } from "@/lib/format";
import { useStaffUser } from "@/lib/useStaffUser";
import {
  apiErrorMessage,
  useLazyListAuditLogsQuery,
  useListAuditLogsQuery,
  useListStaffQuery,
} from "@/store/api";
import {
  actionLabel,
  actionTone,
  actorOf,
  auditCsv,
  describe,
  ENTITY_LABEL,
  labelFor,
  targetOf,
  toQuery,
} from "./logic";
import type { AuditEntry, AuditFilters } from "./types";

const PAGE_SIZE = 10;
/** CSV export reads the matching entries in pages of this size, up to EXPORT_LIMIT. */
const EXPORT_PAGE = 100;
const EXPORT_LIMIT = 5000;

/**
 * ADM-AUD-01: the audit log from hearthly-api (GET /admin/audit-logs), newest first, with
 * filters (staff, action, entity, IST dates), server-side pages, CSV export and an entry
 * detail drawer. super_admin only. Entries are insert-only in the database.
 */
export function AuditLogViewer() {
  const staffUser = useStaffUser();
  const allowed = can(staffUser.staff_role, "admin");
  const [q, setQ] = useState<AuditFilters>({});
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<AuditEntry | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportNote, setExportNote] = useState<{
    tone: "info" | "danger";
    text: string;
  } | null>(null);

  const list = useListAuditLogsQuery(toQuery(q, page, PAGE_SIZE), {
    skip: !allowed,
  });
  const staff = useListStaffQuery(undefined, { skip: !allowed });
  const [fetchPage] = useLazyListAuditLogsQuery();

  if (!allowed) return null;

  const set = (patch: AuditFilters) => {
    setQ((x) => ({ ...x, ...patch }));
    setPage(1);
  };
  const clear = () => {
    setQ({});
    setPage(1);
  };
  const filtered = Object.values(q).some(Boolean);
  const rows = list.data?.items ?? [];
  const total = list.data?.total ?? 0;

  async function exportCsv() {
    setExporting(true);
    setExportNote(null);
    try {
      const all: AuditEntry[] = [];
      for (let p = 1; all.length < EXPORT_LIMIT; p++) {
        const res = await fetchPage(toQuery(q, p, EXPORT_PAGE)).unwrap();
        all.push(...res.items);
        if (res.items.length < EXPORT_PAGE || all.length >= res.total) break;
      }
      downloadCsv(
        "hearthly-audit-log.csv",
        auditCsv(all.slice(0, EXPORT_LIMIT)),
      );
      if (all.length >= EXPORT_LIMIT && total > EXPORT_LIMIT) {
        setExportNote({
          tone: "info",
          text: `The export has the newest ${EXPORT_LIMIT.toLocaleString("en-IN")} entries. Narrow the dates to export the rest.`,
        });
      }
    } catch (e) {
      setExportNote({
        tone: "danger",
        text: `The export did not finish: ${apiErrorMessage(e)}`,
      });
    } finally {
      setExporting(false);
    }
  }

  const columns: Column<AuditEntry>[] = [
    {
      key: "t",
      header: "Time",
      cell: (e) => (
        <span className="whitespace-nowrap">
          {formatDateTime(e.created_at)}
        </span>
      ),
    },
    {
      key: "s",
      header: "Staff",
      cell: (e) => <span className="whitespace-nowrap">{actorOf(e)}</span>,
    },
    {
      key: "a",
      header: "Action",
      cell: (e) => (
        <Pill tone={actionTone(e.action)}>{labelFor(e.action)}</Pill>
      ),
    },
    { key: "g", header: "Target", cell: (e) => targetOf(e) },
    {
      key: "d",
      header: "Details",
      cell: (e) => <span className="line-clamp-2 max-w-80">{describe(e)}</span>,
    },
    { key: "i", header: "IP address", cell: (e) => e.ip ?? "" },
  ];

  return (
    <div className="flex flex-col gap-4">
      <FilterBar aria-label="Audit log filters">
        <SelectField
          label="Staff"
          id="aud-actor"
          value={q.actor ?? ""}
          onChange={(v) => set({ actor: v })}
          options={[
            { value: "", label: "All staff" },
            ...(staff.data ?? []).map((s) => ({
              value: s.user_id,
              label: s.full_name || s.email || s.user_id,
            })),
          ]}
        />
        <SelectField
          label="Action type"
          id="aud-action"
          value={q.action ?? ""}
          onChange={(v) => set({ action: v })}
          options={[
            { value: "", label: "All actions" },
            ...Object.entries(actionLabel).map(([value, label]) => ({
              value,
              label,
            })),
          ]}
        />
        <SelectField
          label="Entity"
          id="aud-entity"
          value={q.entity_type ?? ""}
          onChange={(v) => set({ entity_type: v })}
          options={[
            { value: "", label: "All entities" },
            ...Object.entries(ENTITY_LABEL).map(([value, label]) => ({
              value,
              label,
            })),
          ]}
        />
        <FilterField label="From" htmlFor="aud-from">
          <input
            id="aud-from"
            type="date"
            value={q.from ?? ""}
            max={q.to || undefined}
            onChange={(e) => set({ from: e.target.value })}
            className={fieldClass}
          />
        </FilterField>
        <FilterField label="To" htmlFor="aud-to">
          <input
            id="aud-to"
            type="date"
            value={q.to ?? ""}
            min={q.from || undefined}
            onChange={(e) => set({ to: e.target.value })}
            className={fieldClass}
          />
        </FilterField>
        <Button variant="secondary" disabled={!filtered} onClick={clear}>
          Clear filters
        </Button>
        <Button
          variant="secondary"
          disabled={total === 0}
          loading={exporting}
          onClick={() => void exportCsv()}
        >
          Export as CSV
        </Button>
      </FilterBar>

      {exportNote && <Banner tone={exportNote.tone}>{exportNote.text}</Banner>}

      <DataTable
        columns={columns}
        rows={rows}
        getRowId={(e) => e.id}
        selectedId={open?.id}
        onRowClick={setOpen}
        rowLabel={(e) =>
          `Open audit entry: ${labelFor(e.action)} by ${actorOf(e)}`
        }
        loading={list.isLoading || (list.isFetching && rows.length === 0)}
        error={list.isError ? apiErrorMessage(list.error) : null}
        onRetry={() => void list.refetch()}
        emptyIcon={ScrollText}
        emptyMessage={
          filtered ? "No entries match these filters." : "No entries yet."
        }
        emptyAction={
          filtered ? (
            <Button variant="secondary" onClick={clear}>
              Clear filters
            </Button>
          ) : undefined
        }
        footer={
          <Pager
            page={page}
            pageSize={PAGE_SIZE}
            total={total}
            onPage={setPage}
          />
        }
      />

      {open && (
        <Drawer title="Audit entry" onClose={() => setOpen(null)}>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-body-s">
            {(
              [
                ["Time", formatDateTime(open.created_at)],
                [
                  "Staff",
                  open.actor_email && open.actor_name
                    ? `${open.actor_name} (${open.actor_email})`
                    : actorOf(open),
                ],
                ["Action", `${labelFor(open.action)} (${open.action})`],
                ["Target", targetOf(open)],
                [
                  "Entity",
                  open.target_type
                    ? `${open.target_type} · ${open.target_id ?? ""}`
                    : "",
                ],
                ["Details", describe(open)],
                ["IP address", open.ip ?? "Unknown"],
                [
                  "Device",
                  typeof open.metadata.user_agent === "string"
                    ? open.metadata.user_agent
                    : "Unknown",
                ],
                ["Entry id", open.id],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="font-semibold text-text-muted">{k}</dt>
                <dd className="break-words">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-col gap-1">
            <span className="text-eyebrow font-semibold tracking-[0.08em] text-text-muted uppercase">
              Recorded data
            </span>
            <pre className="overflow-x-auto rounded-control bg-page p-3 text-small">
              {JSON.stringify(open.metadata, null, 2)}
            </pre>
          </div>
          <p className="text-caption text-text-muted">
            Entries are insert-only and cannot be edited.
          </p>
        </Drawer>
      )}
    </div>
  );
}
