import type { KpiTone } from "@/components/ui/KpiTile";
import type { Tone } from "@/components/ui/Pill";
import type { StaffRole } from "@/types";
import { canOperate } from "@/lib/access";
import type {
  CategoryRow,
  NeedsActionSeverity,
  OpsKpis,
  SosAlert,
} from "./types";

/** SOS and assignments change state: ops and super_admin only (others read). */
export const canActOnOps = (role: StaffRole) => canOperate(role);

export const severityPill: Record<
  NeedsActionSeverity,
  { label: string; tone: Tone }
> = {
  urgent: { label: "Urgent", tone: "danger" },
  late: { label: "Late", tone: "warning" },
  review: { label: "Review", tone: "neutral" },
};

/** Targets come from the API (config, not fixed): good when met, watch when within reach. */
export function kpiTones(k: OpsKpis): {
  fill: KpiTone;
  assign: KpiTone;
  noShows: KpiTone;
} {
  return {
    fill:
      k.fill_rate_pct >= k.fill_target_pct
        ? "good"
        : k.fill_rate_pct >= k.fill_target_pct - 10
          ? "watch"
          : "bad",
    assign:
      k.median_assign_min <= k.assign_target_min
        ? "good"
        : k.median_assign_min <= k.assign_target_min * 1.5
          ? "watch"
          : "bad",
    noShows:
      k.no_shows === 0
        ? "good"
        : k.no_shows_searching > 0
          ? "watch"
          : "neutral",
  };
}

/** "18 min", "2 hr" */
export function assignText(min: number | null): string {
  if (min === null) return "None yet";
  if (min >= 120) return `${Math.round(min / 60)} hr`;
  return `${min} min`;
}

/** Open first, then acknowledged; resolved alerts leave the panel. Oldest first inside a status. */
export function activeSos(alerts: SosAlert[]): SosAlert[] {
  const rank = { open: 0, acknowledged: 1, resolved: 2 } as const;
  return alerts
    .filter((a) => a.status !== "resolved")
    .sort(
      (a, b) =>
        rank[a.status] - rank[b.status] ||
        +new Date(a.raised_at) - +new Date(b.raised_at),
    );
}

export const totals = (rows: CategoryRow[]) =>
  rows.reduce(
    (t, r) => ({
      booked: t.booked + r.booked,
      filled: t.filled + r.filled,
      no_shows: t.no_shows + r.no_shows,
    }),
    { booked: 0, filled: 0, no_shows: 0 },
  );

/** Acknowledge an open alert (no-op when it is not open). */
export function acknowledgeSos(
  alerts: SosAlert[],
  id: string,
  by: string,
  at: string,
): SosAlert[] {
  return alerts.map((a) =>
    a.id === id && a.status === "open"
      ? {
          ...a,
          status: "acknowledged",
          acknowledged_by: by,
          acknowledged_at: at,
        }
      : a,
  );
}

/** Resolve an alert; a note is required. */
export function resolveSos(
  alerts: SosAlert[],
  id: string,
  note: string,
): SosAlert[] {
  if (!note.trim()) return alerts;
  return alerts.map((a) =>
    a.id === id && a.status !== "resolved"
      ? { ...a, status: "resolved", resolved_note: note.trim() }
      : a,
  );
}
