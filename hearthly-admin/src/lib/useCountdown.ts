"use client";

import { useEffect, useState } from "react";

/** Seconds left until `untilIso` (ticks every second; 0 once it has passed or when unset). */
export function useCountdown(untilIso: string | undefined | null): number {
  const until = untilIso ? Date.parse(untilIso) : NaN;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (Number.isNaN(until)) return;
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(() => {
      tick();
      if (Date.now() >= until) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [until]);
  if (Number.isNaN(until)) return 0;
  return Math.max(0, Math.ceil((until - now) / 1000));
}

/** 75 -> "1:15", 3600 -> "60:00" */
export function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
