"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { TextField } from "@/components/ui/TextField";
import { SelectInput } from "./fields";
import type { AdminService, ServiceMode, ServiceUnit } from "./types";

const units: ServiceUnit[] = ["item", "hour", "day", "visit"];
const modes: ServiceMode[] = ["fixed", "by_time", "crew_day"];
const SLUG = /^[a-z0-9]+(?:_[a-z0-9]+)*$/;

/** ADM-RTC-05. The new service starts Active, with no rate card until one is drafted and published. */
export function AddServiceDialog({
  categoryId,
  existingSlugs,
  onClose,
  onCreated,
}: {
  categoryId: string;
  existingSlugs: string[];
  onClose: () => void;
  onCreated: (s: AdminService) => void;
}) {
  const [slug, setSlug] = useState("");
  const [en, setEn] = useState("");
  const [hi, setHi] = useState("");
  const [unit, setUnit] = useState<ServiceUnit>("item");
  const [mode, setMode] = useState<ServiceMode>("fixed");
  const [min, setMin] = useState("1");
  const [max, setMax] = useState("10");
  const [errs, setErrs] = useState<Record<string, string>>({});

  const submit = () => {
    const e: Record<string, string> = {};
    if (!SLUG.test(slug))
      e.slug =
        "Use lowercase letters, numbers and underscores, e.g. tap_repair.";
    else if (existingSlugs.includes(slug))
      e.slug = "This slug is already used by another service.";
    if (!en.trim()) e.en = "Enter the English name.";
    if (!hi.trim()) e.hi = "Enter the Hindi name.";
    const minN = Number(min);
    const maxN = Number(max);
    if (!Number.isInteger(minN) || minN < 1) e.min = "Whole number, 1 or more.";
    if (!Number.isInteger(maxN) || maxN < minN)
      e.max = "Whole number, at least the minimum.";
    setErrs(e);
    if (Object.keys(e).length) return;
    onCreated({
      id: `svc-${slug}`,
      category_id: categoryId,
      slug,
      name: { en: en.trim(), hi: hi.trim() },
      unit,
      mode,
      min_qty: minN,
      max_qty: maxN,
      active: true,
    });
  };

  return (
    <Dialog title="Add service" onClose={onClose}>
      <TextField
        label="Slug"
        value={slug}
        onChange={(e) => setSlug(e.target.value.trim())}
        error={errs.slug}
      />
      <TextField
        label="Name (English)"
        value={en}
        onChange={(e) => setEn(e.target.value)}
        error={errs.en}
      />
      <TextField
        label="Name (Hindi)"
        value={hi}
        lang="hi"
        onChange={(e) => setHi(e.target.value)}
        error={errs.hi}
      />
      <div className="grid grid-cols-2 gap-3">
        <SelectInput
          label="Unit"
          value={unit}
          onChange={(v) => setUnit(v as ServiceUnit)}
          options={units.map((u) => ({ value: u, label: u }))}
        />
        <SelectInput
          label="Mode"
          value={mode}
          onChange={(v) => setMode(v as ServiceMode)}
          options={modes.map((m) => ({ value: m, label: m }))}
        />
        <TextField
          label="Min quantity"
          inputMode="numeric"
          value={min}
          onChange={(e) => setMin(e.target.value)}
          error={errs.min}
        />
        <TextField
          label="Max quantity"
          inputMode="numeric"
          value={max}
          onChange={(e) => setMax(e.target.value)}
          error={errs.max}
        />
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={submit}>Add service</Button>
      </div>
    </Dialog>
  );
}
