import { toCsv } from "@/features/control/csv";
import { staffRoleLabel } from "@/lib/access";
import type { AuditLogQuery, StaffRole } from "@/lib/api/types";
import type { AuditEntry, AuditFilters } from "./types";

/**
 * Labels for the actions hearthly-api writes (API_CONTRACT_M1 "Audit action values").
 * Unknown actions (added by later modules) show their raw name.
 */
export const actionLabel: Record<string, string> = {
  "admin.sign_in.success": "Signed in",
  "admin.sign_in.failed": "Sign-in failed",
  "admin.sign_in.locked": "Sign-in locked",
  "admin.mfa_enrolled": "Two-step set up",
  "admin.mfa_verified": "Two-step code passed",
  "admin.mfa_failed": "Two-step code wrong",
  "admin.mfa_locked": "Two-step locked",
  "admin.sign_out": "Signed out",
  "admin.staff.mfa_reset": "Two-step reset",
  "admin.staff.mfa_factors_removed": "Authenticator removed",
  "admin.staff.invited": "Staff invited",
  "admin.staff.invite_revoked": "Invite revoked",
  "admin.staff.invite_accepted": "Invite accepted",
  "admin.staff.role_changed": "Role changed",
  "admin.verification.approved": "Worker approved",
  "admin.verification.rejected": "Worker rejected",
  "admin.verification.document_requested": "Document requested",
  "admin.verification.police_chased": "Police check chased",
  "admin.verification.checks_updated": "Worker checks updated",
};

export const labelFor = (action: string) => actionLabel[action] ?? action;

export const actionTone = (a: string) =>
  a === "admin.sign_in.success" ||
  a === "admin.mfa_verified" ||
  a === "admin.verification.approved"
    ? "success"
    : a.endsWith(".failed") ||
        a.endsWith("_failed") ||
        a.endsWith(".locked") ||
        a.endsWith("_locked") ||
        a === "admin.staff.mfa_reset" ||
        a === "admin.verification.rejected"
      ? "danger"
      : a.startsWith("admin.staff.")
        ? "warning"
        : "neutral";

/** Entity filter values: the target types hearthly-api writes. */
export const ENTITY_LABEL: Record<string, string> = {
  user: "Person",
  staff_invite: "Staff invite",
};

const DOCUMENT: Record<string, string> = {
  aadhaar: "Aadhaar",
  selfie: "Selfie",
  upi: "UPI ID proof",
  police_form: "Police verification form",
  other: "Other document",
};

/** "Police: pending to passed", for each check the entry changed. */
function checkChanges(m: Record<string, unknown>): string {
  const from = (m.from ?? {}) as Record<string, string>;
  const to = (m.to ?? {}) as Record<string, string>;
  const words = (v?: string) => (v ?? "unknown").replace("_", " ");
  return (
    [
      ["police", "Police"],
      ["skill_test", "Skill test"],
    ] as const
  )
    .filter(([key]) => to[key])
    .map(([key, label]) => `${label}: ${words(from[key])} to ${words(to[key])}`)
    .join(", ");
}

const roleName = (r: unknown) =>
  typeof r === "string" && r in staffRoleLabel
    ? staffRoleLabel[r as StaffRole]
    : String(r ?? "");

/** Who or what the entry is about, in words. */
export function targetOf(e: AuditEntry): string {
  if (e.target_type === "user" && e.target_name) return e.target_name;
  const email = e.metadata.email;
  if (e.target_type === "staff_invite" && typeof email === "string")
    return `Invite for ${email}`;
  if (e.target_id) return `${e.target_type ?? "entity"} ${e.target_id}`;
  return "";
}

/** The actor, or why there is none (an account that no longer exists). */
export const actorOf = (e: AuditEntry) =>
  e.actor_name || e.actor_email || (e.actor_id ? "Deleted account" : "System");

/** One line on what happened, from the entry's metadata. */
export function describe(e: AuditEntry): string {
  const m = e.metadata;
  switch (e.action) {
    case "admin.staff.role_changed":
      return `${roleName(m.from)} to ${roleName(m.to)}`;
    case "admin.staff.invited":
      return `${m.email} as ${roleName(m.staff_role)}`;
    case "admin.staff.invite_accepted":
      return `${m.email} joined as ${roleName(m.staff_role)}`;
    case "admin.staff.invite_revoked":
      return m.reason === "email_failed"
        ? `${m.email}: the invite email could not be sent`
        : `${m.email}`;
    case "admin.sign_in.failed":
      return m.reason === "not_admin"
        ? "Not an admin account"
        : typeof m.attempts_left === "number"
          ? `Wrong password, ${m.attempts_left} tries left`
          : "Wrong password";
    case "admin.mfa_failed":
      return typeof m.attempts_left === "number"
        ? `Wrong code, ${m.attempts_left} tries left`
        : "Wrong code";
    case "admin.sign_in.locked":
    case "admin.mfa_locked":
      return m.blocked ? "Attempt while locked" : "Locked for 15 minutes";
    case "admin.sign_out":
      return m.reason === "mfa_reset"
        ? "Signed out everywhere after a two-step reset"
        : m.reason === "role_changed"
          ? "Signed out everywhere after a role change"
          : "Signed out everywhere";
    case "admin.staff.mfa_reset":
      return "Lost phone: authenticator removed, signed out everywhere";
    case "admin.verification.approved":
      return m.helper_only
        ? "Helper jobs only until the skill test passes"
        : "All jobs";
    case "admin.verification.rejected":
      return String(m.reason ?? "");
    case "admin.verification.document_requested": {
      const what = DOCUMENT[String(m.document)] ?? String(m.document ?? "");
      return m.note ? `${what}: ${m.note}` : what;
    }
    case "admin.verification.checks_updated":
      return checkChanges(m);
    default:
      return "";
  }
}

/** IST calendar day (YYYY-MM-DD) of an ISO time. */
export const istDay = (iso: string) =>
  new Date(+new Date(iso) + 5.5 * 3_600_000).toISOString().slice(0, 10);

/** The start of an IST calendar day, as an ISO instant. */
const istStart = (ymd: string) =>
  new Date(`${ymd}T00:00:00+05:30`).toISOString();

const nextDay = (ymd: string) => {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};

/** The viewer's filters as an API query: IST days become [from, to) instants. */
export function toQuery(
  f: AuditFilters,
  page: number,
  pageSize: number,
): AuditLogQuery {
  return {
    ...(f.actor ? { actor_id: f.actor } : {}),
    ...(f.action ? { action: f.action } : {}),
    ...(f.entity_type ? { target_type: f.entity_type } : {}),
    ...(f.from ? { from: istStart(f.from) } : {}),
    ...(f.to ? { to: istStart(nextDay(f.to)) } : {}),
    page,
    page_size: pageSize,
  };
}

export const auditCsv = (rows: AuditEntry[]) =>
  toCsv(
    ["Time", "Staff", "Action", "Target", "Details", "IP address", "Entry id"],
    rows.map((e) => [
      e.created_at,
      actorOf(e),
      labelFor(e.action),
      targetOf(e),
      describe(e),
      e.ip ?? "",
      e.id,
    ]),
  );
