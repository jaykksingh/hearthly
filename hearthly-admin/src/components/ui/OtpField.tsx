"use client";

import { m, useAnimate, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import {
  shakeKeyframes,
  shakeTransition,
  spring,
} from "@/components/motion/presets";
import { cn } from "./cn";

/** Per-box delay of the success wave (left to right). */
export const OTP_WAVE_STEP_MS = 60;

/**
 * 6 boxes, equal width, gap 8, radius 10, digit 22/700.
 * Filled: 2px ink. Current: 2px marigold. Wrong code: 2px rose (and a shake).
 * Success: a leaf-green wave runs across the boxes.
 */
export function OtpField({
  value,
  onChange,
  length = 6,
  invalid,
  success,
  shakeKey = 0,
  disabled,
  autoFocus,
  label = "6-digit code",
}: {
  value: string;
  onChange: (v: string) => void;
  length?: number;
  invalid?: boolean;
  /** Code accepted: run the green wave. */
  success?: boolean;
  /** Change to shake the boxes (wrong code). */
  shakeKey?: number;
  disabled?: boolean;
  autoFocus?: boolean;
  label?: string;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const reduce = useReducedMotion();
  const digits = value.padEnd(length, " ").split("");

  useEffect(() => {
    if (shakeKey === 0 || reduce || !scope.current) return;
    animate(scope.current, shakeKeyframes, shakeTransition);
  }, [shakeKey, reduce, animate, scope]);

  const focus = (i: number) =>
    refs.current[Math.min(Math.max(i, 0), length - 1)]?.focus();

  const set = (raw: string, from: number) => {
    const clean = raw.replace(/\D/g, "");
    if (!clean) return;
    const next = (value.slice(0, from) + clean).slice(0, length);
    onChange(next);
    focus(next.length >= length ? length - 1 : next.length);
  };

  return (
    <div
      ref={scope}
      role="group"
      aria-label={label}
      className="grid grid-cols-6 gap-2"
    >
      {digits.map((d, i) => {
        const filled = d.trim() !== "";
        const current = i === value.length;
        const waveDelay = reduce ? 0 : (i * OTP_WAVE_STEP_MS) / 1000;
        return (
          <m.div
            key={i}
            className="relative min-w-0"
            // Boxes pop in one after another.
            initial={{ opacity: 0, scale: 0.6, y: 6 }}
            animate={
              success
                ? {
                    opacity: 1,
                    y: 0,
                    scale: [1, 1.12, 1],
                    transition: { delay: waveDelay, duration: 0.28 },
                  }
                : { opacity: 1, scale: 1, y: 0 }
            }
            transition={{ ...spring.pop, delay: i * 0.035 }}
          >
            <input
              ref={(el) => {
                refs.current[i] = el;
              }}
              aria-label={`Digit ${i + 1}`}
              aria-invalid={invalid || undefined}
              inputMode="numeric"
              autoComplete={i === 0 ? "one-time-code" : "off"}
              autoFocus={autoFocus && i === 0}
              disabled={disabled}
              value={filled ? d : ""}
              maxLength={length} // allows paste into any box
              onChange={(e) => set(e.target.value, i)}
              onKeyDown={(e) => {
                if (e.key === "Backspace") {
                  e.preventDefault();
                  onChange(value.slice(0, Math.max(0, filled ? i : i - 1)));
                  focus(filled ? i : i - 1);
                } else if (e.key === "ArrowLeft") focus(i - 1);
                else if (e.key === "ArrowRight") focus(i + 1);
              }}
              onFocus={(e) => e.target.select()}
              style={{ transitionDelay: `${waveDelay}s` }}
              className={cn(
                "h-13 w-full min-w-0 rounded-control text-center text-screen-title font-bold tabular-nums transition-colors duration-200",
                success
                  ? "border-2 border-leaf bg-leaf-soft text-leaf-text"
                  : invalid
                    ? "border-2 border-rose bg-surface text-ink"
                    : filled
                      ? "border-2 border-ink bg-surface text-ink"
                      : current
                        ? "border-2 border-marigold bg-surface text-ink"
                        : "border border-line bg-surface text-ink",
              )}
            />
            {/* A ring settles onto the box as each digit lands. */}
            {filled && !success && !invalid && (
              <m.span
                key={`${i}-${d}`}
                aria-hidden
                className="pointer-events-none absolute inset-0 rounded-control border-2 border-ink"
                initial={{ opacity: 0.5, scale: 1.18 }}
                animate={{ opacity: 0, scale: 1 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
              />
            )}
          </m.div>
        );
      })}
    </div>
  );
}
