import type {
  BookingStatus,
  CallOutcome,
  CandidateFlag,
  CandidateTier,
  Candidate,
  CancelReason,
  IneligibleReason,
  QueueReason,
  QueueSeverity,
  QuoteStatus,
} from "./types";
import type { StaffRole } from "@/types";
import { canOperate } from "@/lib/access";
import type { Tone } from "@/components/ui/Pill";

/** Staff roles that may change a booking (contract 10.3); `support` is read-only. */
export const canWriteDispatch = (role: StaffRole) => canOperate(role);

export const READ_ONLY_NOTE = "Support is read-only on the dispatch desk.";

export const severityPill: Record<
  QueueSeverity,
  { label: string; tone: Tone }
> = {
  urgent: { label: "Urgent", tone: "danger" },
  late: { label: "Late", tone: "warning" },
  unfilled: { label: "Unfilled", tone: "neutral" },
};

export const reasonLabel: Record<QueueReason, string> = {
  unfilled: "No worker found",
  substitute_pending: "Finding substitute",
  late_calloff: "Late call-off",
  crew_partial: "Crew partly filled",
  late_worker: "Worker running late",
};

export const statusLabel: Partial<Record<BookingStatus, string>> = {
  requested: "Requested",
  quote_pending: "Quote requested",
  quote_received: "Quote ready",
  finding_worker: "Finding worker",
  unfilled: "Unfilled",
  assigned: "Assigned",
  substitute_pending: "Finding substitute",
  canceled: "Canceled",
};

export const statusTone = (s: BookingStatus): Tone =>
  s === "assigned"
    ? "success"
    : s === "canceled"
      ? "neutral"
      : s === "unfilled"
        ? "danger"
        : "warning";

export const tierLabel: Record<CandidateTier, string> = {
  skilled: "Skilled",
  standard: "Standard",
  helper: "Helper",
};

export const flagLabel: Record<CandidateFlag, string> = {
  known_substitute: "Known substitute",
  outside_partner_radius: "Outside own radius",
  busy_nearby: "Busy nearby",
};

export const ineligibleLabel: Record<IneligibleReason, string> = {
  offline: "Offline",
  unavailable: "Not available at the slot",
  overlap: "Has an overlapping job",
  outside_radius: "Outside the radius",
  not_approved: "Not approved",
  police_expired: "Police verification expired",
  helper_only: "Helper only",
  already_contacted: "Already contacted",
  no_location: "No location",
};

/** Reasons that "force" may skip (contract 5.6); approval, police and helper_only never. */
export const FORCEABLE: IneligibleReason[] = [
  "offline",
  "unavailable",
  "overlap",
  "outside_radius",
];

export const outcomeLabel: Record<CallOutcome, string> = {
  reached: "Reached the customer",
  no_answer: "No answer",
  rescheduled: "Customer rescheduled",
  cancel_requested: "Customer asked to cancel",
};

export const cancelReasonLabel: Record<CancelReason, string> = {
  customer_request: "Customer request",
  duplicate: "Duplicate booking",
  unserviceable: "Cannot be served",
  fraud: "Fraud",
  other: "Other",
};

export const quoteStatusLabel: Record<QuoteStatus, string> = {
  requested: "Requested",
  visit_scheduled: "Visit scheduled",
  quoted: "Quoted",
  accepted: "Accepted",
  declined: "Declined",
  expired: "Expired",
  canceled: "Canceled",
};

export const scopeLabel: Record<string, string> = {
  one_wall: "One wall",
  one_room: "One room",
  full_flat_2bhk: "Full flat (2 BHK)",
  other: "Other",
};

export const tradeName = (t: string) =>
  t.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

/** "Slot started 25 min ago" / "Starts in 1 h 20 min". */
export function startsInText(min: number | null): string {
  if (min === null) return "No slot";
  const abs = Math.abs(min);
  const t =
    abs >= 60
      ? `${Math.floor(abs / 60)} h${abs % 60 ? ` ${abs % 60} min` : ""}`
      : `${abs} min`;
  return min < 0 ? `Started ${t} ago` : `Starts in ${t}`;
}

export function ageText(min: number): string {
  return min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`;
}

/** Why a candidate ranks where it does (ADM-DSP-03): the inputs behind the score. */
export function candidateReasons(c: Candidate): string[] {
  const out: string[] = [];
  out.push(
    c.distance_km === null
      ? "Distance unknown"
      : `${c.distance_km.toFixed(1)} km away`,
  );
  out.push(
    c.rating === null
      ? "No rating"
      : `${c.rating.toFixed(1)} rating${c.rating_is_placeholder ? " (default)" : ""}`,
  );
  out.push(
    c.load_today === 0
      ? "Free today"
      : `${c.load_today} job${c.load_today === 1 ? "" : "s"} today`,
  );
  out.push(`${tierLabel[c.tier]} tier`);
  return out;
}

/** Seconds between two ISO times, floored at 0. Countdowns use server_now, never the device clock. */
export function secondsBetween(toIso: string, fromIso: string): number {
  return Math.max(
    0,
    Math.round((Date.parse(toIso) - Date.parse(fromIso)) / 1000),
  );
}

export function countdownText(sec: number): string {
  if (sec <= 0) return "expired";
  return sec >= 60 ? `${Math.floor(sec / 60)} min ${sec % 60} s` : `${sec} s`;
}
