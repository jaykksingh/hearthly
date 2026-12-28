"use client";

import { useState } from "react";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { TextField } from "@/components/ui/TextField";
import { paiseToRupees, rupeesToPaise } from "@/lib/money";
import { pricingSettings } from "./data";
import type { PricingSettings } from "./types";

/** Convenience fee and target commission (static dummy settings; saving only shows the banner). */
export function PricingSettingsCard() {
  return (
    <Panel title="Pricing settings">
      <PricingForm initial={pricingSettings} />
    </Panel>
  );
}

function PricingForm({ initial }: { initial: PricingSettings }) {
  const [fee, setFee] = useState(paiseToRupees(initial.convenience_fee_paise));
  const [pct, setPct] = useState(String(initial.commission_target_pct));
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);

  const save = () => {
    const feeP = rupeesToPaise(fee);
    const pctN = Number(pct);
    const e: Record<string, string> = {};
    if (feeP === null) e.fee = "Enter an amount in rupees.";
    if (pct.trim() === "" || !Number.isFinite(pctN) || pctN < 0 || pctN > 100)
      e.pct = "Enter a percentage from 0 to 100.";
    setErrs(e);
    if (feeP === null || e.pct) return;
    setSaved(true);
  };

  return (
    <div className="flex flex-col gap-3 p-4">
      <TextField
        label="Convenience fee (₹)"
        inputMode="decimal"
        value={fee}
        onChange={(e) => {
          setFee(e.target.value);
          setSaved(false);
        }}
        error={errs.fee}
      />
      <TextField
        label="Target commission (%)"
        inputMode="decimal"
        value={pct}
        onChange={(e) => {
          setPct(e.target.value);
          setSaved(false);
        }}
        error={errs.pct}
      />
      {saved && <Banner tone="success">Pricing settings saved.</Banner>}
      <Button onClick={save} className="self-start">
        Save settings
      </Button>
    </div>
  );
}
