/** CSV helpers for report and audit exports (ADM-RPT-02). RFC 4180 quoting, plus a guard against spreadsheet formula injection. */
export type CsvCell = string | number | null | undefined;

export function csvCell(v: CsvCell): string {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s) && typeof v === "string") s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(header: string[], rows: CsvCell[][]): string {
  return [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
}

/** Paise to a plain rupee number string for spreadsheets: 24950 -> "249.50". */
export const paiseCsv = (p: number) => (p / 100).toFixed(2);

export function downloadCsv(filename: string, csv: string) {
  const url = URL.createObjectURL(
    new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
