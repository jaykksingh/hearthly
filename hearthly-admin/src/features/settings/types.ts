/**
 * Proposed API shapes. Dispatch and cancellation follow API_CONTRACT_M4 4.1
 * (`/admin/settings/:group`); service_area, commission and guarantee are proposed groups.
 */
export interface SettingsValues {
  /** settings.service_area.name (proposed) */
  area_name: string;
  /** settings.dispatch.radius_km */
  radius_km: number;
  /** settings.dispatch.offer_timeout_seconds */
  offer_timeout_seconds: number;
  /** settings.dispatch.workers_per_round */
  workers_per_round: number;
  /** settings.dispatch.escalate_after_minutes */
  escalate_after_minutes: number;
  /** settings.dispatch.substitute_late_calloff_minutes */
  substitute_minutes: number;
  /** settings.cancellation.fee_after_assignment_paise */
  cancellation_fee_paise: number;
  /** settings.guarantee.rework_guarantee_days (proposed) */
  rework_guarantee_days: number;
  /** settings.commission.* (proposed), percent */
  commission_house_help_pct: number;
  commission_cook_pct: number;
  commission_repair_trades_pct: number;
  commission_project_trades_pct: number;
  commission_party_helper_pct: number;
}
