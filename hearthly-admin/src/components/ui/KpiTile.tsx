import { cn } from "./cn";

export type KpiTone = "good" | "watch" | "bad" | "neutral";

const toneClass: Record<KpiTone, string> = {
  good: "text-leaf-text",
  watch: "text-marigold-text",
  bad: "text-rose-text",
  neutral: "text-text-muted",
};

/** White, 1px border, radius 12, padding 14 16; value Baloo 2 30/700 tabular. */
export function KpiTile({
  label,
  value,
  footnote,
  tone = "neutral",
  className,
}: {
  label: string;
  value: React.ReactNode;
  footnote?: string;
  tone?: KpiTone;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-0.5 rounded-panel border border-line bg-surface px-4 py-3.5",
        className,
      )}
    >
      <span className="text-caption text-text-muted">{label}</span>
      <span className="font-display text-page-title font-bold tabular-nums">
        {value}
      </span>
      {footnote && (
        <span className={cn("text-small font-semibold", toneClass[tone])}>
          {footnote}
        </span>
      )}
    </div>
  );
}

/** KPI row: grid auto-fit, min 180 (45 on the 4px scale), gap 12. */
export function KpiRow({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(calc(var(--spacing)*45),1fr))] gap-3">
      {children}
    </div>
  );
}
