"use client";

import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { can } from "@/lib/access";
import { ActionDialog } from "@/features/ops/ActionDialog";

import { Eyebrow, NumberField } from "@/features/control/fields";
import { fieldClass } from "@/components/ui/FilterBar";
import { settingsDefaults, supportedLanguages } from "./data";
import {
  countChanges,
  fromForm,
  toForm,
  validate,
  type SettingsErrors,
  type SettingsForm as Form,
} from "./logic";
import { useStaffUser } from "@/lib/useStaffUser";

const commissionRows: [keyof Form, string][] = [
  ["commission_house_help_pct", "House help"],
  ["commission_cook_pct", "Cook"],
  ["commission_repair_trades_pct", "Electrician, plumber, carpenter"],
  ["commission_project_trades_pct", "Painter, mason and helpers"],
  ["commission_party_helper_pct", "Party helper"],
];

/** ADM-SET-01..05: service area, matching, substitutes, cancellation fee, commission, rework guarantee, languages, with an unsaved-changes bar. */
export function SettingsForm() {
  const staffUser = useStaffUser();
  const [saved, setSaved] = useState<Form>(() => toForm(settingsDefaults));
  const [form, setForm] = useState<Form>(saved);
  const [errors, setErrors] = useState<SettingsErrors>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const changes = countChanges(saved, form);

  useEffect(() => {
    if (changes === 0) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [changes]);

  if (!can(staffUser.staff_role, "admin")) return null;

  const set = (k: keyof Form) => (v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    setNotice(null);
    setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const field = (
    k: keyof Form,
    label: string,
    unit: string,
    helper?: string,
    width?: string,
  ) => (
    <NumberField
      label={label}
      value={form[k]}
      onChange={set(k)}
      unit={unit}
      helper={helper}
      error={errors[k]}
      width={width}
    />
  );

  const save = () => {
    const e = validate(form);
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    const next = toForm(fromForm(form));
    setSaved(next);
    setForm(next);
    setNotice("Settings saved. Changes apply to new bookings only.");
  };

  return (
    <div className="flex flex-col gap-5">
      {notice && <Banner tone="success">{notice}</Banner>}
      {Object.keys(errors).length > 0 && (
        <Banner tone="danger">
          Fix the highlighted fields, then save again.
        </Banner>
      )}

      <Panel title="Service area">
        <div className="grid grid-cols-[repeat(auto-fit,minmax(calc(var(--spacing)*60),1fr))] gap-4 p-4">
          <div className="flex flex-col gap-1">
            <label htmlFor="set-area">
              <Eyebrow>Area</Eyebrow>
            </label>
            <input
              id="set-area"
              value={form.area_name}
              onChange={(e) => set("area_name")(e.target.value)}
              aria-invalid={errors.area_name ? true : undefined}
              className={`${fieldClass} h-11`}
            />
            {errors.area_name && (
              <span className="text-caption font-semibold text-rose-text">
                {errors.area_name}
              </span>
            )}
          </div>
          {field("radius_km", "Radius", "km from the center")}
        </div>
      </Panel>

      <Panel title="Matching">
        <div className="grid grid-cols-[repeat(auto-fit,minmax(calc(var(--spacing)*60),1fr))] gap-4 p-4">
          {field(
            "offer_timeout_seconds",
            "Offer timeout",
            "seconds",
            "How long a worker has to accept an offer.",
          )}
          {field(
            "workers_per_round",
            "Workers per offer round",
            "workers",
            "Offers go out to this many nearby workers at once.",
          )}
          {field(
            "escalate_after_minutes",
            "Escalate to dispatch after",
            "minutes",
            "Unfilled bookings move to the dispatch team.",
          )}
        </div>
      </Panel>

      <Panel title="Substitutes">
        <div className="p-4">
          {field(
            "substitute_minutes",
            "Find a substitute up to",
            "minutes before the slot",
            "Applies to recurring help when the regular worker cannot come.",
          )}
        </div>
      </Panel>

      <Panel title="Cancellation fees">
        <div className="p-4">
          {field(
            "cancellation_fee_paise",
            "Fee after a worker is assigned (₹)",
            "charged to the customer, paid to the worker",
            "Free to cancel before a worker is assigned. Sample value until the owner decides.",
            "w-36",
          )}
        </div>
      </Panel>

      <Panel title="Commission">
        <table className="w-full min-w-0 border-collapse text-body-s">
          <thead>
            <tr className="text-left text-small font-semibold text-text-muted">
              <th scope="col" className="px-4 py-2.5">
                Category
              </th>
              <th scope="col" className="px-4 py-2.5">
                Commission (%)
              </th>
            </tr>
          </thead>
          <tbody>
            {commissionRows.map(([k, label]) => (
              <tr key={k} className="border-t border-line align-top">
                <th scope="row" className="px-4 py-2 text-left font-normal">
                  {label}
                </th>
                <td className="px-4 py-2">
                  <input
                    aria-label={`${label} commission`}
                    inputMode="numeric"
                    value={form[k]}
                    onChange={(e) => set(k)(e.target.value)}
                    aria-invalid={errors[k] ? true : undefined}
                    className={`${fieldClass} w-28 tabular-nums ${errors[k] ? "border-2 border-rose" : ""}`}
                  />
                  {errors[k] && (
                    <div className="text-caption font-semibold text-rose-text">
                      {errors[k]}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="border-t border-line px-4 py-3 text-caption text-text-muted">
          Material is paid at cost with no markup. Tips go 100% to the worker.
          Sample percentages until the owner decides.
        </p>
      </Panel>

      <div className="flex flex-wrap items-start gap-4">
        <Panel title="Rework guarantee" className="min-w-0 flex-1 basis-80">
          <div className="p-4">
            {field(
              "rework_guarantee_days",
              "Repairs are redone free for",
              "days",
            )}
          </div>
        </Panel>
        <Panel title="Languages" className="min-w-0 flex-1 basis-80">
          <div className="flex flex-col gap-2.5 p-4">
            <div className="flex flex-wrap gap-2">
              {supportedLanguages.map((l) => (
                <span
                  key={l}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-pill border border-leaf bg-leaf-soft px-3.5 font-semibold text-leaf-text"
                >
                  <Check size={18} aria-hidden />
                  {l}
                </span>
              ))}
            </div>
            <span className="text-caption text-text-muted">
              The Partner app shows Hindi first, with an English toggle. No
              other languages.
            </span>
          </div>
        </Panel>
      </div>

      {changes > 0 && (
        <div
          role="region"
          aria-label="Unsaved changes"
          className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 rounded-panel border border-line bg-surface px-4 py-3"
        >
          <span className="text-text-muted">
            {changes} {changes === 1 ? "change" : "changes"} not saved yet.
            Changes apply to new bookings only.
          </span>
          <div className="flex gap-2.5">
            <Button variant="secondary" onClick={() => setConfirmDiscard(true)}>
              Discard changes
            </Button>
            <Button onClick={save}>Save settings</Button>
          </div>
        </div>
      )}
      {confirmDiscard && (
        <ActionDialog
          title="Discard unsaved changes?"
          confirmLabel="Discard changes"
          destructive
          onClose={() => setConfirmDiscard(false)}
          onConfirm={() => {
            setForm(saved);
            setErrors({});
            setConfirmDiscard(false);
          }}
        >
          <p>
            {changes} {changes === 1 ? "change goes" : "changes go"} back to the
            last saved settings.
          </p>
        </ActionDialog>
      )}
    </div>
  );
}
