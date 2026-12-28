/** Audit log (ADM-AUD-01). Entries come from hearthly-api GET /admin/audit-logs. */
export type { AuditLogItem as AuditEntry } from "@/lib/api/types";

/** The viewer's filters (dates are IST calendar days, YYYY-MM-DD). */
export interface AuditFilters {
  actor?: string;
  action?: string;
  entity_type?: string;
  from?: string;
  to?: string;
}
