import { useId } from "react";
import { fieldClass } from "@/components/ui/FilterBar";
import { cn } from "@/components/ui/cn";

/** Pill toggle used for audience, channel and schedule choices (aria-pressed). */
export function Chip({
  pressed,
  onClick,
  children,
  disabled,
}: {
  pressed: boolean;
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "min-h-touch rounded-pill px-4.5 text-body-s font-semibold disabled:opacity-50",
        pressed
          ? "bg-ink text-white"
          : "border border-line bg-surface text-ink",
      )}
    >
      {children}
    </button>
  );
}

/** Eyebrow label above a group of controls. */
export function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-eyebrow font-semibold tracking-[0.08em] text-text-muted uppercase">
      {children}
    </span>
  );
}

/** Label, a number input with a unit, helper and error. */
export function NumberField({
  label,
  value,
  onChange,
  unit,
  helper,
  error,
  width = "w-24",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  unit?: string;
  helper?: string;
  error?: string;
  width?: string;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id}>
        <Eyebrow>{label}</Eyebrow>
      </label>
      <div className="flex items-center gap-2">
        <input
          id={id}
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || helper ? `${id}-m` : undefined}
          className={cn(
            fieldClass,
            "h-11 tabular-nums",
            width,
            error && "border-2 border-rose",
          )}
        />
        {unit && <span className="text-text-muted">{unit}</span>}
      </div>
      {(error || helper) && (
        <span
          id={`${id}-m`}
          className={cn(
            "text-caption",
            error ? "font-semibold text-rose-text" : "text-text-muted",
          )}
        >
          {error ?? helper}
        </span>
      )}
    </div>
  );
}
