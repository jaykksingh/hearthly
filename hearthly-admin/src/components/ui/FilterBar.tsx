import { Icon } from "@/components/icons";
import { cn } from "./cn";

/** Fields 40 high, radius 8, value 15. */
export const fieldClass =
  "h-10 rounded-field border border-line bg-surface px-3 text-body-s text-ink placeholder:text-text-muted";

/** Filters sit in one wrapping row, gap 10, above the table. */
export function FilterBar({
  children,
  className,
  ...rest
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      role="group"
      className={cn("flex flex-wrap items-end gap-2.5", className)}
      {...rest}
    >
      {children}
    </div>
  );
}

/** Label 13/600 textMuted above the control. */
export function FilterField({
  label,
  htmlFor,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <label
        htmlFor={htmlFor}
        className="text-small font-semibold text-text-muted"
      >
        {label}
      </label>
      {children}
    </div>
  );
}

export function SelectField({
  label,
  id,
  value,
  onChange,
  options,
}: {
  label: string;
  id: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <FilterField label={label} htmlFor={id}>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={fieldClass}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FilterField>
  );
}

export function SearchField({
  label = "Search",
  id,
  value,
  onChange,
  placeholder,
}: {
  label?: string;
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <FilterField label={label} htmlFor={id} className="min-w-56 flex-1">
      <div className="relative">
        <Icon
          name="search"
          size="rowS"
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-muted"
        />
        <input
          id={id}
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={cn(fieldClass, "w-full pl-9")}
        />
      </div>
    </FilterField>
  );
}
