/**
 * Exact rupee <-> paise conversion. Works on the decimal string, never on
 * floats, so "19.99" is always 1999 paise.
 */

/** "249" · "249.5" · "1,249.50" -> paise; null when not a valid amount (max 2 decimals, >= 0). */
export function rupeesToPaise(input: string): number | null {
  const s = input.trim().replace(/^₹\s*/, "").replace(/,/g, "");
  const m = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(s);
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0") || 0);
}

/** Paise -> editable rupee string with no grouping: 24900 -> "249", 24950 -> "249.50". */
export function paiseToRupees(paise: number): string {
  const whole = Math.trunc(paise / 100);
  const frac = Math.abs(paise % 100);
  return frac === 0
    ? String(whole)
    : `${whole}.${String(frac).padStart(2, "0")}`;
}
