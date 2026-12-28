"use client";

import { m, useAnimate, useReducedMotion } from "motion/react";
import { useEffect } from "react";
import {
  shakeKeyframes,
  shakeTransition,
  spring,
} from "@/components/motion/presets";

/** White sign-in card. Springs in on mount; `shakeKey` changes shake it (rejected input). */
export function CardShell({
  step,
  title,
  subtitle,
  shakeKey = 0,
  children,
}: {
  step: string;
  title: string;
  subtitle?: string;
  shakeKey?: number;
  children: React.ReactNode;
}) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const reduce = useReducedMotion();

  useEffect(() => {
    if (shakeKey === 0 || reduce || !scope.current) return;
    animate(scope.current, shakeKeyframes, shakeTransition);
  }, [shakeKey, reduce, animate, scope]);

  return (
    <m.div
      initial={{ opacity: 0, y: 18, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={spring.enter}
    >
      <div
        ref={scope}
        className="flex flex-col gap-4.5 rounded-card border border-line bg-surface p-7 shadow-sm"
      >
        <m.div
          className="flex flex-col gap-1"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...spring.enter, delay: 0.06 }}
        >
          <span className="text-eyebrow font-bold text-marigold-text uppercase">
            {step}
          </span>
          <h1 className="font-display text-screen-title font-bold">{title}</h1>
          {subtitle && (
            <p className="text-body-s text-text-muted">{subtitle}</p>
          )}
        </m.div>
        {children}
      </div>
    </m.div>
  );
}
