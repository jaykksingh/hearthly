"use client";

import { X } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { useId, useRef } from "react";
import { iconSizes } from "@/components/icons";
import { duration, ease, spring } from "@/components/motion/presets";
import { useModal } from "./useModal";

function DrawerPanel({
  title,
  subtitle,
  onClose,
  busy,
  footer,
  children,
}: DrawerProps) {
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);
  useModal(ref, onClose, busy);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <m.div
        aria-hidden
        className="absolute inset-0 bg-scrim"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: duration.base, ease: ease.out }}
        onMouseDown={() => {
          if (!busy) onClose();
        }}
      />
      <m.aside
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{
          x: "100%",
          transition: { duration: duration.base, ease: ease.inOut },
        }}
        transition={spring.drawer}
        className="relative flex h-full w-full max-w-md flex-col bg-surface shadow-md"
      >
        <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2
              id={titleId}
              className="font-display text-section-title font-bold"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="text-caption text-text-muted">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
            className="-m-1 rounded-field p-2 text-text-muted hover:bg-page hover:text-ink disabled:opacity-50"
          >
            <X size={iconSizes.row} aria-hidden />
          </button>
        </header>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
          {children}
        </div>
        {footer && (
          <footer className="flex flex-wrap justify-end gap-2.5 border-t border-line px-5 py-4">
            {footer}
          </footer>
        )}
      </m.aside>
    </div>
  );
}

export interface DrawerProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  /** Blocks Escape and scrim dismissal while an action runs. */
  busy?: boolean;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

/** Side sheet from the right on a scrim. Springs in, slides out. */
export function Drawer({ open, ...props }: DrawerProps & { open: boolean }) {
  return (
    <AnimatePresence>{open && <DrawerPanel {...props} />}</AnimatePresence>
  );
}
