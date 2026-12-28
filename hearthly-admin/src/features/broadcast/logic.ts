import { DEMO_NOW } from "@/lib/demo-user";
import type {
  BroadcastAudience,
  BroadcastChannel,
  BroadcastLanguage,
  BroadcastStatus,
  DltTemplate,
} from "./types";

export const MAX_CHARS = 1000;

export const channelLabel: Record<BroadcastChannel, string> = {
  whatsapp: "WhatsApp",
  sms: "SMS",
  push: "Push",
};
export const languageLabel: Record<BroadcastLanguage, string> = {
  hi: "Hindi",
  en: "English",
};

export interface DltGuard {
  /** Approved templates for this audience and language (SMS only). */
  approved: DltTemplate[];
  /** Why sending is blocked, or null. */
  blocked: string | null;
}

/**
 * ADM-BRD-02: SMS on an Indian operator must use a DLT-approved template. With no
 * approved template for the audience and language, sending is blocked with a reason.
 */
export function dltGuard(
  channel: BroadcastChannel,
  audience: BroadcastAudience,
  language: BroadcastLanguage,
  templates: DltTemplate[],
): DltGuard {
  if (channel !== "sms") return { approved: [], blocked: null };
  const approved = templates.filter(
    (t) =>
      t.status === "approved" &&
      t.audience === audience &&
      t.language === language,
  );
  if (approved.length > 0) return { approved, blocked: null };
  const pending = templates.some(
    (t) =>
      t.status === "pending" &&
      t.audience === audience &&
      t.language === language,
  );
  return {
    approved,
    blocked: `There is no approved DLT template for ${languageLabel[language]} SMS to ${audience}. ${
      pending
        ? "A template is waiting for operator approval."
        : "Register a template with the operator first."
    } Pick another channel or language, or wait for approval.`,
  };
}

/** ISO string for a date (YYYY-MM-DD) and time (HH:mm) in IST, or null when incomplete. */
export function scheduleIso(date: string, time: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time))
    return null;
  const d = new Date(`${date}T${time}:00+05:30`);
  return Number.isNaN(+d) ? null : d.toISOString();
}

export function validateSchedule(
  date: string,
  time: string,
  now = DEMO_NOW,
): string | null {
  const iso = scheduleIso(date, time);
  if (!iso) return "Choose a send date and time.";
  if (+new Date(iso) <= now) return "Choose a time in the future.";
  return null;
}

export const statusTone = (s: BroadcastStatus) =>
  s === "sent" ? "success" : s === "scheduled" ? "neutral" : "danger";
export const statusLabel = (s: BroadcastStatus, reason?: string) =>
  s === "sent"
    ? "Sent"
    : s === "scheduled"
      ? "Scheduled"
      : s === "blocked"
        ? (reason ?? "Blocked")
        : "Failed";
