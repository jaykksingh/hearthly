import type { Bilingual } from "@/types";

export type ServiceUnit = "item" | "hour" | "day" | "visit";
export type ServiceMode = "fixed" | "by_time" | "crew_day";

export interface AdminService {
  id: string;
  category_id: string;
  slug: string;
  name: Bilingual;
  description?: Bilingual | null;
  unit: ServiceUnit;
  mode: ServiceMode;
  min_qty: number;
  max_qty: number;
  active: boolean;
}
export interface AdminCategory {
  id: string;
  slug: string;
  name: Bilingual;
  icon: string;
  active: boolean;
  booking_modes: string[];
  services: AdminService[];
}
export interface RateCard {
  id: string;
  version: number;
  customer_price_paise: number;
  worker_payout_paise: number;
  commission_paise: number;
  commission_pct: number;
  status: "draft" | "published";
  effective_from: string | null;
  note: string | null;
  created_by: string | null;
  published_at: string | null;
}
export interface RateCardRow {
  service: AdminService;
  current: RateCard | null;
  scheduled: RateCard | null;
  draft: RateCard | null;
}
export interface RatePair {
  customer_price_paise: number;
  worker_payout_paise: number;
}
export interface RateHistoryItem {
  service: Pick<AdminService, "id" | "slug" | "name">;
  version: number;
  effective_from: string;
  from: RatePair | null;
  to: RatePair;
  author: { id: string; full_name: string };
  note: string;
  published_at: string;
}
export interface SurgeRule {
  id: string;
  label: Bilingual;
  scope: "category" | "service";
  category_id: string | null;
  service_id: string | null;
  pct: number;
  starts_at: string;
  ends_at: string;
  active: boolean;
}
export interface SurgeInput {
  label: Bilingual;
  scope: "category" | "service";
  category_id?: string;
  service_id?: string;
  pct: number;
  starts_at: string;
  ends_at: string;
}
export interface PricingSettings {
  convenience_fee_paise: number;
  commission_target_pct: number;
}
