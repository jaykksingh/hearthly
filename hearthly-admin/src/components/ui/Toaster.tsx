"use client";

import {
  CircleCheck,
  Info,
  TriangleAlert,
  X,
  type LucideIcon,
} from "lucide-react";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { useEffect } from "react";
import { iconSizes } from "@/components/icons";
import { duration, ease, spring } from "@/components/motion/presets";
import { useAppDispatch, useAppSelector } from "@/store";
import { toastDismissed, type Toast, type ToastTone } from "@/store/uiSlice";
import { cn } from "./cn";

const toneStyle: Record<ToastTone, { icon: LucideIcon; iconClass: string }> = {
  success: { icon: CircleCheck, iconClass: "text-leaf" },
  danger: { icon: TriangleAlert, iconClass: "text-rose" },
  info: { icon: Info, iconClass: "text-marigold-text" },
};

function ToastItem({ toast }: { toast: Toast }) {
  const dispatch = useAppDispatch();
  const reduce = useReducedMotion();
  const { icon: Ico, iconClass } = toneStyle[toast.tone];

  // Always dismisses on time: a toast that paused under a resting pointer (toasts
  // appear bottom right, where the pointer often is) would never go away.
  useEffect(() => {
    if (!toast.durationMs) return;
    const id = setTimeout(
      () => dispatch(toastDismissed(toast.id)),
      toast.durationMs,
    );
    return () => clearTimeout(id);
  }, [dispatch, toast.id, toast.durationMs]);

  return (
    <m.li
      layout={!reduce}
      initial={{ opacity: 0, y: 16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{
        opacity: 0,
        x: 32,
        transition: { duration: duration.fast, ease: ease.out },
      }}
      transition={spring.snappy}
      className="pointer-events-auto flex w-full items-start gap-3 rounded-panel border border-line bg-surface px-3.5 py-3 shadow-md"
    >
      <Ico
        size={iconSizes.row}
        className={cn("mt-0.5 shrink-0", iconClass)}
        aria-hidden
      />
      <p className="min-w-0 flex-1 text-body-s text-ink">{toast.message}</p>
      <button
        type="button"
        onClick={() => dispatch(toastDismissed(toast.id))}
        aria-label="Dismiss notification"
        className="-m-1 shrink-0 rounded-field p-1 text-text-muted hover:bg-page hover:text-ink"
      >
        <X size={iconSizes.pill} aria-hidden />
      </button>
    </m.li>
  );
}

/** Toast stack, bottom right. The live region is always mounted so screen readers hear new toasts. */
export function Toaster() {
  const toasts = useAppSelector((s) => s.ui.toasts);
  return (
    <section
      aria-label="Notifications"
      aria-live="polite"
      role="status"
      className="pointer-events-none fixed right-4 bottom-4 z-60 flex w-full max-w-sm flex-col"
    >
      <ol className="flex flex-col gap-2">
        <AnimatePresence initial={false}>
          {toasts.map((t) => (
            <ToastItem key={t.id} toast={t} />
          ))}
        </AnimatePresence>
      </ol>
    </section>
  );
}
