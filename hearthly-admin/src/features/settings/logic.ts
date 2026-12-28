import { paiseToRupees, rupeesToPaise } from "@/lib/money";
import type { SettingsValues } from "./types";

export type SettingsForm = Record<keyof SettingsValues, string>;

export const toForm = (v: SettingsValues): SettingsForm => ({
  area_name: v.area_name,
  radius_km: String(v.radius_km),
  offer_timeout_seconds: String(v.offer_timeout_seconds),
  workers_per_round: String(v.workers_per_round),
  escalate_after_minutes: String(v.escalate_after_minutes),
  substitute_minutes: String(v.substitute_minutes),
  cancellation_fee_paise: paiseToRupees(v.cancellation_fee_paise),
  rework_guarantee_days: String(v.rework_guarantee_days),
  commission_house_help_pct: String(v.commission_house_help_pct),
  commission_cook_pct: String(v.commission_cook_pct),
  commission_repair_trades_pct: String(v.commission_repair_trades_pct),
  commission_project_trades_pct: String(v.commission_project_trades_pct),
  commission_party_helper_pct: String(v.commission_party_helper_pct),
});

/** Number of fields that differ from the saved form (ADM-SET-05). */
export function countChanges(saved: SettingsForm, form: SettingsForm): number {
  return (Object.keys(saved) as (keyof SettingsForm)[]).filter(
    (k) => saved[k].trim() !== form[k].trim(),
  ).length;
}

const RANGES: Partial<Record<keyof SettingsValues, [number, number, string]>> =
  {
    radius_km: [1, 50, "km"],
    offer_timeout_seconds: [10, 600, "seconds"],
    workers_per_round: [1, 50, "workers"],
    escalate_after_minutes: [1, 240, "minutes"],
    substitute_minutes: [0, 720, "minutes"],
    rework_guarantee_days: [0, 90, "days"],
    commission_house_help_pct: [0, 100, "percent"],
    commission_cook_pct: [0, 100, "percent"],
    commission_repair_trades_pct: [0, 100, "percent"],
    commission_project_trades_pct: [0, 100, "percent"],
    commission_party_helper_pct: [0, 100, "percent"],
  };

export type SettingsErrors = Partial<Record<keyof SettingsValues, string>>;

export function validate(form: SettingsForm): SettingsErrors {
  const e: SettingsErrors = {};
  if (!form.area_name.trim()) e.area_name = "Enter the service area name.";
  for (const [k, [lo, hi, unit]] of Object.entries(RANGES) as [
    keyof SettingsValues,
    [number, number, string],
  ][]) {
    const raw = form[k].trim();
    const n = Number(raw);
    if (!/^\d+$/.test(raw) || n < lo || n > hi)
      e[k] = `Enter a whole number from ${lo} to ${hi} (${unit}).`;
  }
  const fee = rupeesToPaise(form.cancellation_fee_paise);
  if (fee === null || fee > 100000)
    e.cancellation_fee_paise = "Enter an amount from ₹0 to ₹1,000.";
  return e;
}

export function fromForm(form: SettingsForm): SettingsValues {
  return {
    area_name: form.area_name.trim(),
    radius_km: Number(form.radius_km),
    offer_timeout_seconds: Number(form.offer_timeout_seconds),
    workers_per_round: Number(form.workers_per_round),
    escalate_after_minutes: Number(form.escalate_after_minutes),
    substitute_minutes: Number(form.substitute_minutes),
    cancellation_fee_paise: rupeesToPaise(form.cancellation_fee_paise) ?? 0,
    rework_guarantee_days: Number(form.rework_guarantee_days),
    commission_house_help_pct: Number(form.commission_house_help_pct),
    commission_cook_pct: Number(form.commission_cook_pct),
    commission_repair_trades_pct: Number(form.commission_repair_trades_pct),
    commission_project_trades_pct: Number(form.commission_project_trades_pct),
    commission_party_helper_pct: Number(form.commission_party_helper_pct),
  };
}
