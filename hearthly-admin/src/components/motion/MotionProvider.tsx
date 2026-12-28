"use client";

import { LazyMotion, MotionConfig, domMax } from "motion/react";

/**
 * - `LazyMotion strict`: components use the small `m` component; importing the
 *   full `motion` component throws, which keeps the bundle in check.
 * - `reducedMotion="user"`: with the OS "reduce motion" setting on, transform and
 *   layout animations are skipped (opacity fades remain). Components that animate
 *   other values (count-ups, chart draws, timed waves) also check useReducedMotion().
 * domMax is needed for the sidebar's shared-layout spring.
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}
