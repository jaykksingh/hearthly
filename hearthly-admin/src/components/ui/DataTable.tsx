import { Inbox, type LucideIcon } from "lucide-react";
import { Banner } from "./Banner";
import { cn } from "./cn";
import { EmptyState } from "./EmptyState";
import { Panel } from "./Panel";
import { SkeletonRows } from "./Skeleton";

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => React.ReactNode;
  /** Numbers right-aligned and tabular. */
  numeric?: boolean;
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  getRowId: (row: T) => string;
  title?: React.ReactNode;
  actions?: React.ReactNode;
  /** Selected or flagged rows use marigoldSoft. */
  selectedId?: string | null;
  onRowClick?: (row: T) => void;
  rowLabel?: (row: T) => string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyMessage?: string;
  emptyIcon?: LucideIcon;
  emptyAction?: React.ReactNode;
  /** Narrowest table width in px before the panel scrolls sideways. Default: 110px per column. */
  minWidth?: number;
  /** Rendered under the table inside the panel (e.g. pagination). */
  footer?: React.ReactNode;
  className?: string;
}

/** Panel + table with loading, error and empty states built in (PLT-DSN-04/06). */
export function DataTable<T>({
  columns,
  rows,
  getRowId,
  title,
  actions,
  selectedId,
  onRowClick,
  rowLabel,
  loading,
  error,
  onRetry,
  emptyMessage = "Nothing here yet.",
  emptyIcon = Inbox,
  emptyAction,
  minWidth,
  footer,
  className,
}: DataTableProps<T>) {
  let body: React.ReactNode;
  if (loading) {
    body = <SkeletonRows />;
  } else if (error) {
    body = (
      <div className="p-4">
        <Banner tone="danger" onRetry={onRetry}>
          {error}
        </Banner>
      </div>
    );
  } else if (rows.length === 0) {
    body = (
      <EmptyState
        icon={emptyIcon}
        message={emptyMessage}
        action={emptyAction}
      />
    );
  } else {
    body = (
      <div className="overflow-x-auto">
        <table
          className="w-full border-collapse text-left text-body-s"
          style={{ minWidth: minWidth ?? columns.length * 110 }}
        >
          <thead>
            <tr className="text-small font-semibold text-text-muted">
              {columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={cn(
                    "px-4 py-2.5 font-semibold whitespace-nowrap",
                    c.numeric && "text-right",
                  )}
                >
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const id = getRowId(row);
              const selected = id === selectedId;
              return (
                <tr
                  key={id}
                  className={cn(
                    "border-t border-line",
                    selected && "bg-marigold-soft",
                    onRowClick && "cursor-pointer",
                  )}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                >
                  {columns.map((c, i) => (
                    <td
                      key={c.key}
                      className={cn(
                        "px-4 py-2.5",
                        c.numeric && "text-right tabular-nums",
                      )}
                    >
                      {onRowClick && i === 0 ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRowClick(row);
                          }}
                          aria-label={rowLabel?.(row)}
                          aria-current={selected || undefined}
                          className="text-left"
                        >
                          {c.cell(row)}
                        </button>
                      ) : (
                        c.cell(row)
                      )}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <Panel title={title} actions={actions} className={className}>
      {body}
      {footer && (
        <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3">
          {footer}
        </div>
      )}
    </Panel>
  );
}
