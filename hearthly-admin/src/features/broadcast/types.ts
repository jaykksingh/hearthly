/** Proposed API shapes for this area (UI runs on static data in data.ts). */
export type BroadcastAudience = "workers" | "customers";
export type BroadcastChannel = "whatsapp" | "sms" | "push";
export type BroadcastLanguage = "hi" | "en";
export type BroadcastStatus = "sent" | "scheduled" | "blocked" | "failed";

export interface BroadcastTarget {
  audience: BroadcastAudience;
  /** Trade slug for workers; "" or undefined means all trades. */
  trade?: string;
  /** Society id; "" or undefined means all societies. */
  society?: string;
  language: BroadcastLanguage;
}

export interface BroadcastOptions {
  trades: { value: string; label: string }[];
  societies: { id: string; name: string }[];
}

export type DltStatus = "approved" | "pending" | "rejected";

export interface DltTemplate {
  id: string;
  name: string;
  sender_id: string;
  language: BroadcastLanguage;
  audience: BroadcastAudience;
  status: DltStatus;
  body: string;
}

export interface BroadcastInput extends BroadcastTarget {
  channel: BroadcastChannel;
  message: string;
  /** Required when channel is sms and the template must be approved. */
  dlt_template_id?: string;
  /** ISO time, or null to send now. */
  send_at: string | null;
}

export interface BroadcastRow {
  id: string;
  at: string;
  audience_label: string;
  channel: BroadcastChannel;
  message: string;
  delivered: number | null;
  total: number | null;
  status: BroadcastStatus;
  blocked_reason?: string;
}
