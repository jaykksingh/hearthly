import type { SettingsValues } from "./types";

/** Sample defaults from the PRD (not commitments). Fee and commission are samples until the owner decides. */
export const settingsDefaults: SettingsValues = {
  area_name: "Greater Noida West",
  radius_km: 5,
  offer_timeout_seconds: 30,
  workers_per_round: 6,
  escalate_after_minutes: 10,
  substitute_minutes: 60,
  cancellation_fee_paise: 5000,
  rework_guarantee_days: 7,
  commission_house_help_pct: 15,
  commission_cook_pct: 15,
  commission_repair_trades_pct: 20,
  commission_project_trades_pct: 18,
  commission_party_helper_pct: 15,
};

export const supportedLanguages = ["Hindi", "English"] as const;
