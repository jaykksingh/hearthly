import type { StaffRole } from "@/types";
import type { DisputeAction, DisputeDetail } from "./types";
import { formatMoney } from "@/lib/format";

export interface Sla {
  breached: boolean;
  /** "3h 20m left", "45m left", "Breached by 2h 0m". */
  label: string;
  tone: "danger" | "warning" | "neutral";
}

const hm = (ms: number) => {
  const mins = Math.floor(Math.abs(ms) / 60_000);
  const h = Math.floor(mins / 60);
  return h > 0 ? `${h}h ${mins % 60}m` : `${mins}m`;
};

/** SLA state for a dispute due at `due` (24 h decision window). Under 4 h left is a warning. */
export function slaOf(due: string | number | Date, now: number): Sla {
  const left = +new Date(due) - now;
  if (left < 0)
    return { breached: true, label: `Breached by ${hm(left)}`, tone: "danger" };
  return {
    breached: false,
    label: `${hm(left)} left`,
    tone: left < 4 * 3_600_000 ? "warning" : "neutral",
  };
}

export const actionLabel = (
  a: DisputeAction,
  d?: Pick<DisputeDetail, "kind" | "bill">,
): string => {
  switch (a) {
    case "approve_bill":
      return "Approve bill";
    case "approve_partial":
      return d?.bill
        ? `Approve partial ${formatMoney(d.bill.disputed_market_paise / 100)}`
        : "Approve partial";
    case "refund":
      return d?.kind === "material_bill" ? "Reject and refund" : "Refund";
    case "rework":
      return "Arrange rework";
    case "warn_worker":
      return "Warn worker";
    case "close":
      return "Close without action";
  }
};

export const needsAmount = (a: DisputeAction) =>
  a === "refund" || a === "approve_partial";

/** Default amount in paise for the resolution dialog. */
export function defaultAmount(a: DisputeAction, d: DisputeDetail): number {
  if (a === "approve_partial" && d.bill) return d.bill.disputed_market_paise;
  return d.amount_paise;
}

export const resolutionLabel = (a: DisputeAction) =>
  actionLabel(a).replace(/^Approve partial.*/, "Approved partial");

/**
 * Actions the role may take on an open dispute. Refunds are issued by Finance and
 * super_admin (API_CONTRACT_M1 matrix note); support can review but not resolve.
 */
export function allowedActions(
  d: Pick<DisputeDetail, "kind" | "status">,
  role: StaffRole,
): DisputeAction[] {
  if (d.status !== "open") return [];
  const finance = role === "super_admin" || role === "finance";
  if (!finance && role !== "ops") return [];
  const acts: DisputeAction[] = [];
  if (d.kind === "material_bill") {
    acts.push("approve_bill", "approve_partial");
    if (finance) acts.push("refund");
  } else {
    if (finance) acts.push("refund");
    acts.push("rework", "warn_worker");
  }
  acts.push("close");
  return acts;
}
