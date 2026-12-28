/**
 * Time helpers for the static dummy data. The demo "now" itself lives in
 * src/lib/demo-user.ts (`DEMO_NOW`); every feature uses that one value.
 */
export { DEMO_DAY_START, DEMO_NOW } from "@/lib/demo-user";

export const MIN = 60_000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;
export const iso = (ms: number) => new Date(ms).toISOString();
