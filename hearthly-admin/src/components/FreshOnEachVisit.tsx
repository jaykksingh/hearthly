"use client";

import { Fragment, useEffect, useRef, useState } from "react";

/**
 * Next keeps recently visited pages alive (React <Activity>) and restores their state
 * when you come back. The sign-in steps must start clean on every visit (no "Signing in"
 * spinner, no old code, the right ?error= message), so this remounts its children after
 * the page has been hidden: Activity runs effect cleanups on hide.
 *
 * React StrictMode (dev) also runs cleanup + effect back to back at mount; that must not
 * remount (it would wipe what was typed before hydration). StrictMode re-runs the effect
 * synchronously, a real hide does not, so the cleanup checks one microtask later.
 */
export function FreshOnEachVisit({ children }: { children: React.ReactNode }) {
  const [visit, setVisit] = useState(0);
  const runs = useRef(0);
  useEffect(() => {
    runs.current += 1;
    const at = runs.current;
    return () => {
      queueMicrotask(() => {
        if (runs.current === at) setVisit((n) => n + 1);
      });
    };
  }, []);
  return <Fragment key={visit}>{children}</Fragment>;
}
