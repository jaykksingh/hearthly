import { Icon, type IconName } from "@/components/icons";
import { cn } from "./cn";

export type Tone = "success" | "warning" | "danger" | "neutral";

const toneClass: Record<Tone, string> = {
  success: "bg-leaf-soft text-leaf-text",
  warning: "bg-marigold-soft text-marigold-text",
  danger: "bg-rose-soft text-rose-text",
  neutral: "bg-indigo-soft text-ink",
};

/** Status pill: 12/700, padding 2 10. Always carries words, never colour alone. */
export function Pill({
  tone = "neutral",
  icon,
  children,
  className,
}: {
  tone?: Tone;
  icon?: IconName;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-pill px-2.5 py-0.5 text-eyebrow font-bold whitespace-nowrap",
        toneClass[tone],
        className,
      )}
    >
      {icon && <Icon name={icon} size="pillS" />}
      {children}
    </span>
  );
}

/** "Sample data" pill: indigoSoft, 13/600 (remove in production). */
export function SampleDataPill() {
  return (
    <span className="rounded-pill bg-indigo-soft px-3 py-1 text-small font-semibold text-text-muted">
      Sample data
    </span>
  );
}
