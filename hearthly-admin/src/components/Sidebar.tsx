"use client";

import { m } from "motion/react";
import { usePathname } from "next/navigation";
import { spring } from "@/components/motion/presets";
import { NavItem } from "@/components/NavItem";
import { navItems } from "@/lib/nav";

/**
 * Ink sidebar: width 240 (basis 220, max 240), padding 20 14, gap 4.
 * Stacks above the content below about 800 px (the `stack` breakpoint).
 * Slides in once when the console opens; the active item springs between links.
 */
export function Sidebar({
  counts = {},
  lockedHrefs = [],
  footer,
}: {
  /** Count badges by href. */
  counts?: Record<string, number>;
  lockedHrefs?: string[];
  footer?: React.ReactNode;
}) {
  const pathname = usePathname();
  return (
    <m.aside
      initial={{ opacity: 0, x: -16 }}
      animate={{ opacity: 1, x: 0 }}
      transition={spring.enter}
      className="flex w-full shrink-0 flex-col gap-4 bg-ink px-3.5 py-5 stack:w-auto stack:max-w-60 stack:basis-55 stack:grow"
    >
      <div className="px-3 pb-1">
        <span className="font-display text-screen-title font-extrabold text-on-dark-marigold">
          Hearthly
        </span>{" "}
        <span className="text-caption font-semibold text-white">Admin</span>
      </div>
      <nav
        aria-label="Admin"
        className="grid grid-cols-2 gap-1 stack:flex stack:flex-col"
      >
        {navItems.map((i) => (
          <NavItem
            key={i.href}
            href={i.href}
            label={i.label}
            active={pathname === i.href || pathname.startsWith(i.href + "/")}
            count={counts[i.href]}
            locked={lockedHrefs.includes(i.href)}
          />
        ))}
      </nav>
      {footer && <div className="mt-auto">{footer}</div>}
    </m.aside>
  );
}
