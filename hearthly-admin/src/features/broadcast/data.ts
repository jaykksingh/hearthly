import { DEMO_NOW } from "@/lib/demo-user";
import type { BroadcastRow, DltTemplate } from "./types";

const H = 3_600_000;
const D = 24 * H;
const iso = (offsetMs: number) => new Date(DEMO_NOW + offsetMs).toISOString();

export const dltTemplates: DltTemplate[] = [
  {
    id: "dlt-1",
    name: "Festival demand (customers, English)",
    sender_id: "HRTHLY",
    language: "en",
    audience: "customers",
    status: "approved",
    body: "Festival slots are filling fast. Book your service now in the Hearthly app.",
  },
  {
    id: "dlt-2",
    name: "Offer (customers, Hindi)",
    sender_id: "HRTHLY",
    language: "hi",
    audience: "customers",
    status: "approved",
    body: "त्योहार से पहले अपनी सर्विस बुक करें। Hearthly ऐप खोलें।",
  },
  {
    id: "dlt-3",
    name: "Availability (workers, English)",
    sender_id: "HRTHLY",
    language: "en",
    audience: "workers",
    status: "approved",
    body: "Demand is high this week. Update your availability in the Hearthly Partner app.",
  },
  {
    id: "dlt-4",
    name: "Availability (workers, Hindi)",
    sender_id: "HRTHLY",
    language: "hi",
    audience: "workers",
    status: "pending",
    body: "इस हफ़्ते ज़्यादा काम आएगा। ऐप में अपनी उपलब्धता अपडेट करें।",
  },
  {
    id: "dlt-5",
    name: "Old promo (customers, English)",
    sender_id: "HRTHLY",
    language: "en",
    audience: "customers",
    status: "rejected",
    body: "Flat 50% off. Book now.",
  },
];

export const societies = [
  { id: "soc-1", name: "Gaur City 2" },
  { id: "soc-2", name: "Ace Divino" },
  { id: "soc-3", name: "Supertech Capetown" },
];
export const trades = [
  ["cook", "Cook"],
  ["house_help", "House help"],
  ["electrician", "Electrician"],
  ["plumber", "Plumber"],
  ["carpenter", "Carpenter"],
  ["painter", "Painter"],
  ["mason", "Mason"],
  ["helper", "Helper"],
  ["party_helper", "Party helper"],
].map(([value, label]) => ({ value, label }));

const hash = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967295;
};

export function audienceCount(q: {
  audience?: string | null;
  trade?: string | null;
  society?: string | null;
  language?: string | null;
}) {
  let n = q.audience === "customers" ? 4200 : 310;
  if (q.trade) n = Math.round(n * (0.1 + hash(q.trade) * 0.15));
  if (q.society)
    n = Math.max(1, Math.round(n * (0.12 + hash(q.society) * 0.1)));
  if (q.language === "en") n = Math.round(n * 0.4);
  else n = Math.round(n * 0.6);
  return n;
}

export const seedBroadcasts = (): BroadcastRow[] => [
  {
    id: "bc-1",
    at: iso(-14 * D),
    audience_label: "All workers · Hindi",
    channel: "whatsapp",
    message: "Keep your UPI ID up to date",
    delivered: 298,
    total: 310,
    status: "sent",
  },
  {
    id: "bc-2",
    at: iso(-16 * D),
    audience_label: "Customers, Gaur City 2",
    channel: "sms",
    message: "Diwali painting slots are open",
    delivered: 412,
    total: 420,
    status: "sent",
  },
  {
    id: "bc-3",
    at: iso(-18 * D),
    audience_label: "Electricians · English",
    channel: "push",
    message: "Festival lights demand is rising",
    delivered: 51,
    total: 64,
    status: "sent",
  },
  {
    id: "bc-4",
    at: iso(2 * D),
    audience_label: "Cooks, Gaur City 2 · Hindi",
    channel: "whatsapp",
    message: "Diwali week availability",
    delivered: null,
    total: null,
    status: "scheduled",
  },
  {
    id: "bc-5",
    at: iso(-20 * D),
    audience_label: "Customers · English",
    channel: "sms",
    message: "New: tap leak fix from ₹149",
    delivered: 96,
    total: 400,
    status: "blocked",
    blocked_reason: "Blocked, template not approved",
  },
];
