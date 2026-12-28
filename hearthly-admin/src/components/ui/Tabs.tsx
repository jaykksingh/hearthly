import { cn } from "./cn";

export interface TabItem {
  id: string;
  label: string;
  count?: number;
}

/** Text tabs with counts; active is ink 700 with a 3px marigold underline. */
export function Tabs({
  items,
  value,
  onChange,
  label,
}: {
  items: TabItem[];
  value: string;
  onChange: (id: string) => void;
  label: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="flex flex-wrap gap-1 border-b border-line"
    >
      {items.map((t) => {
        const active = t.id === value;
        return (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(t.id)}
            className={cn(
              "-mb-px px-3.5 py-2.5 text-body-s",
              active
                ? "border-b-3 border-marigold font-bold text-ink"
                : "border-b-3 border-transparent text-text-muted",
            )}
          >
            {t.label}
            {t.count !== undefined && ` · ${t.count}`}
          </button>
        );
      })}
    </div>
  );
}
