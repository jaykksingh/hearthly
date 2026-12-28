import { DEMO_NOW } from "@/lib/demo-user";

/**
 * The current time for SLA countdowns and "sent at" checks. In the static demo it is
 * always the fixed `DEMO_NOW`, so every screen agrees and nothing drifts.
 */
export function useNow(): number {
  return DEMO_NOW;
}
