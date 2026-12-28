"use client";

import {
  animate,
  m,
  useInView,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import { useEffect, useRef } from "react";
import { duration, ease } from "./presets";

/**
 * Number that counts up from 0 when it scrolls into view. Screen readers get the
 * final value straight away (the animated digits are aria-hidden). Jumps to the
 * value with reduce motion.
 */
export function CountUp({
  value,
  format = (n) => Math.round(n).toLocaleString("en-IN"),
  durationS = duration.content,
  delayS = 0,
}: {
  value: number;
  format?: (n: number) => string;
  durationS?: number;
  delayS?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const mv = useMotionValue(reduce ? value : 0);
  const text = useTransform(mv, (n) => format(n));

  useEffect(() => {
    if (reduce) {
      mv.set(value);
      return;
    }
    if (!inView) return;
    const controls = animate(mv, value, {
      duration: durationS,
      delay: delayS,
      ease: ease.out,
    });
    return () => controls.stop();
  }, [inView, reduce, value, durationS, delayS, mv]);

  return (
    <span ref={ref}>
      <span className="sr-only">{format(value)}</span>
      <m.span aria-hidden>{text}</m.span>
    </span>
  );
}
