"use client";

import { Eye, EyeOff } from "lucide-react";
import { useId, useState } from "react";
import { iconSizes } from "@/components/icons";
import { cn } from "./cn";

/**
 * Form fields are 48 high, radius 10, label 15/600 above. Error: 2px rose border, roseText 14/600.
 * `revealable` (password fields): an eye button at the right shows or hides what was typed.
 */
export function TextField({
  label,
  error,
  helper,
  className,
  revealable,
  ...input
}: {
  label: string;
  error?: string | null;
  helper?: string;
  /** Password field with a show/hide button. */
  revealable?: boolean;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const msgId = `${id}-msg`;
  const [shown, setShown] = useState(false);
  const canReveal = !!revealable && input.type === "password";
  const field = (
    <input
      id={id}
      aria-invalid={error ? true : undefined}
      aria-describedby={error || helper ? msgId : undefined}
      className={cn(
        "h-12 w-full rounded-control bg-surface px-3.5 text-body text-ink disabled:bg-page disabled:text-text-muted",
        error ? "border-2 border-rose" : "border border-line",
        canReveal && "pr-12",
      )}
      {...input}
      type={canReveal && shown ? "text" : input.type}
      // Never offer to autocorrect or spell-check a visible password.
      {...(canReveal && shown
        ? { autoCapitalize: "off", autoCorrect: "off", spellCheck: false }
        : {})}
    />
  );
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-body-s font-semibold">
        {label}
      </label>
      {canReveal ? (
        <div className="relative">
          {field}
          <button
            type="button"
            aria-label={
              shown
                ? `Hide ${label.toLowerCase()}`
                : `Show ${label.toLowerCase()}`
            }
            aria-pressed={shown}
            aria-controls={id}
            title={shown ? "Hide password" : "Show password"}
            disabled={input.disabled}
            // Keep the caret where it is in the field.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setShown((s) => !s)}
            className="absolute inset-y-0 right-0.5 flex w-touch items-center justify-center rounded-control text-text-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
          >
            {shown ? (
              <EyeOff size={iconSizes.row} aria-hidden />
            ) : (
              <Eye size={iconSizes.row} aria-hidden />
            )}
          </button>
        </div>
      ) : (
        field
      )}
      {(error || helper) && (
        <span
          id={msgId}
          className={
            error
              ? "text-caption font-semibold text-rose-text"
              : "text-caption text-text-muted"
          }
        >
          {error ?? helper}
        </span>
      )}
    </div>
  );
}
