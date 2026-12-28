"use client";

import { m } from "motion/react";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { spring } from "@/components/motion/presets";
import { cn } from "@/components/ui/cn";

/**
 * Height 40, padding 0 12, radius 8. Idle onDarkMuted; active darkSurface + white 600.
 * The active fill is one shared element that springs between items.
 */
export function NavItem({
  href,
  label,
  active,
  count,
  locked,
}: {
  href: string;
  label: string;
  active?: boolean;
  /** Marigold count pill, 12/700. */
  count?: number;
  /** Role cannot use this route (kept visible: the nav is fixed). */
  locked?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex min-h-10 items-center justify-between gap-2 rounded-field px-3 text-body transition-colors duration-150",
        active
          ? "font-semibold text-white"
          : "text-on-dark-muted hover:bg-dark-surface/60 hover:text-white",
      )}
    >
      {active && (
        <m.span
          layoutId="nav-active"
          aria-hidden
          className="absolute inset-0 rounded-field bg-dark-surface"
          transition={spring.snappy}
        />
      )}
      <span className="relative truncate">{label}</span>
      {locked && (
        <span className="relative shrink-0">
          <Icon name="private" size="pillS" />
          <span className="sr-only">(no access)</span>
        </span>
      )}
      {count !== undefined && count > 0 && (
        <m.span
          className="relative rounded-pill bg-marigold px-2 text-eyebrow font-bold text-ink tabular-nums"
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ ...spring.pop, delay: 0.2 }}
        >
          <span className="sr-only">Count: </span>
          {count}
        </m.span>
      )}
    </Link>
  );
}
