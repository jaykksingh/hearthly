import type { Transition } from "motion/react";

/**
 * Motion presets for the admin console. Everything is short: UI motion should
 * confirm what happened, never make staff wait. The DESIGN_SPEC baseline is
 * 200 ms ease-out for sheets and selection.
 */
export const ease = {
  out: [0.16, 1, 0.3, 1],
  inOut: [0.65, 0, 0.35, 1],
} as const;

export const duration = {
  /** Hover and press feedback, fades. */
  fast: 0.15,
  /** Page transitions, sheets, selection (spec: 200 ms). */
  base: 0.2,
  /** Count-ups and chart draws (content, not chrome). */
  content: 0.7,
} as const;

export const spring = {
  /** Cards and sheets arriving. */
  enter: { type: "spring", stiffness: 420, damping: 34, mass: 0.8 },
  /** Sidebar active pill, toast stack. */
  snappy: { type: "spring", stiffness: 520, damping: 38 },
  /** Small pops (OTP boxes, badges). */
  pop: { type: "spring", stiffness: 700, damping: 24 },
  /** Drawers. */
  drawer: { type: "spring", stiffness: 460, damping: 42 },
} satisfies Record<string, Transition>;

export const fadeUp = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: duration.base, ease: ease.out },
} as const;

/** Horizontal shake for a rejected input (wrong password, wrong code). ~350 ms. */
export const shakeKeyframes = { x: [0, -10, 9, -7, 5, -2, 0] };
export const shakeTransition: Transition = { duration: 0.35, ease: "easeOut" };
