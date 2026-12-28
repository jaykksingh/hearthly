"use client";

import { Suspense } from "react";

import { MotionProvider } from "@/components/motion/MotionProvider";
import { SessionWatcher } from "@/components/SessionWatcher";
import { Toaster } from "@/components/ui/Toaster";
import type { AppStore } from "@/store";
import { StoreProvider } from "@/store/StoreProvider";

/** Client-side app context: Redux store (RTK Query), motion settings, toasts, session watcher. */
export function Providers({
  children,
  store,
  watchSession = true,
}: {
  children: React.ReactNode;
  store?: AppStore;
  /** Tests without a router turn the session watcher off. */
  watchSession?: boolean;
}) {
  return (
    <StoreProvider store={store}>
      <MotionProvider>
        {children}
        <Toaster />
        {watchSession && (
          // It reads the URL (usePathname), which Next only allows inside Suspense.
          <Suspense fallback={null}>
            <SessionWatcher />
          </Suspense>
        )}
      </MotionProvider>
    </StoreProvider>
  );
}
