"use client";

import { m } from "motion/react";
import { duration, ease } from "./presets";

/**
 * Enter transition for a page (rendered by app/(dashboard)/template.tsx, which
 * re-mounts on every navigation). Quick fade and lift; no exit, so navigation is
 * never held back by an animation.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  return (
    <m.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: duration.base, ease: ease.out }}
      className="flex min-w-0 flex-col"
    >
      {children}
    </m.div>
  );
}
