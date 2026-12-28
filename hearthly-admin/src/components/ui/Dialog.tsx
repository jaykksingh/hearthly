"use client";

import { AnimatePresence, m } from "motion/react";
import { useId, useRef } from "react";
import { duration, ease, spring } from "@/components/motion/presets";
import { useModal } from "./useModal";

export interface DialogProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  /** Blocks Escape and scrim dismissal while an action runs. */
  busy?: boolean;
}

function DialogPanel({ title, onClose, children, busy }: DialogProps) {
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);
  useModal(ref, onClose, busy);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <m.div
        aria-hidden
        className="absolute inset-0 bg-scrim"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: duration.fast, ease: ease.out }}
        onMouseDown={() => {
          if (!busy) onClose();
        }}
      />
      <m.div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{
          opacity: 0,
          scale: 0.96,
          y: 8,
          transition: { duration: duration.fast, ease: ease.inOut },
        }}
        transition={spring.enter}
        className="relative flex w-full max-w-md flex-col gap-4 rounded-panel bg-surface p-5"
      >
        <h2 id={titleId} className="font-display text-section-title font-bold">
          {title}
        </h2>
        {children}
      </m.div>
    </div>
  );
}

/**
 * Modal on a scrim. Escape or scrim click dismisses unless `busy`. Scales in, and
 * scales out when `open` turns false. `open` defaults to true so a dialog can also be
 * rendered conditionally (`{show && <Dialog …/>}`); it then closes without the exit
 * animation, because there is nothing left mounted to animate out.
 */
export function Dialog({
  open = true,
  ...props
}: DialogProps & { open?: boolean }) {
  return (
    <AnimatePresence>{open && <DialogPanel {...props} />}</AnimatePresence>
  );
}
