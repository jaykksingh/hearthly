import { Loader2 } from "lucide-react";
import { cn } from "./cn";

export type ButtonVariant = "primary" | "secondary" | "destructive" | "verify";
export type ButtonSize = "default" | "main" | "form";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-ink text-white",
  secondary: "border border-line bg-surface text-ink",
  destructive: "border border-rose bg-surface text-rose-text",
  // Admin never uses marigold buttons except the sign-in "Verify" (ADM-AUTH-02).
  verify: "bg-marigold text-ink hover:bg-marigold-pressed",
};

const sizes: Record<ButtonSize, string> = {
  default: "min-h-10 px-3.5 text-body-s",
  main: "min-h-11 px-4.5 text-body",
  form: "min-h-12 px-4.5 text-body",
};

export const buttonClass = (
  variant: ButtonVariant = "primary",
  size: ButtonSize = "default",
  className?: string,
) =>
  cn(
    "inline-flex items-center justify-center gap-2 rounded-field font-semibold",
    "disabled:cursor-not-allowed disabled:border-0 disabled:bg-line disabled:text-text-muted",
    variants[variant],
    sizes[size],
    className,
  );

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
};

/**
 * Admin button. Disabled buttons should say why in the label,
 * e.g. "Approve (waiting for police verification)".
 */
export function Button({
  variant,
  size,
  loading,
  disabled,
  className,
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass(variant, size, className)}
      {...rest}
    >
      {loading && <Loader2 size={16} className="animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
