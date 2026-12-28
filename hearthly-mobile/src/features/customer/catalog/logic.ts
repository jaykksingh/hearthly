import type { Category, Quote, QuoteRequest, Service, Text2 } from '@/types';
import type { IconName } from '@/shared/components/Icon';
import { pick } from '@/shared/i18n/text';

const norm = (s: string) => s.toLocaleLowerCase().normalize('NFC').trim();

const matches = (name: Text2, q: string) =>
  norm(name.en).includes(q) || norm(name.hi).includes(q);

export type SearchResult = {
  categories: Category[];
  services: { category: Category; service: Service }[];
};

/**
 * Local search (CUS-HOME-02): a service or category whose English or Hindi
 * name contains the query. A category match does not pull in all its
 * services; it is listed once, as a category.
 */
export function searchCatalog(
  categories: Category[],
  query: string,
): SearchResult {
  const q = norm(query);
  if (!q) {
    return { categories: [], services: [] };
  }
  return {
    categories: categories.filter(c => matches(c.name, q)),
    services: categories.flatMap(c =>
      (c.services ?? [])
        .filter(s => matches(s.name, q))
        .map(service => ({ category: c, service })),
    ),
  };
}

export const hasResults = (r: SearchResult) =>
  r.categories.length + r.services.length > 0;

/** Contract icon names (lucide) to our icon set, falling back by slug. */
const ICONS: Record<string, IconName> = {
  'spray-can': 'houseHelp',
  'cooking-pot': 'cook',
  zap: 'electrician',
  droplet: 'plumber',
  ruler: 'carpenter',
  'paint-roller': 'painter',
  'brick-wall': 'mason',
  'party-popper': 'partyHelper',
};
const SLUG_ICONS: Record<string, IconName> = {
  house_help: 'houseHelp',
  cook: 'cook',
  electrician: 'electrician',
  plumber: 'plumber',
  carpenter: 'carpenter',
  painter: 'painter',
  mason: 'mason',
  party_helper: 'partyHelper',
};
export const categoryIcon = (icon: string, slug: string): IconName =>
  ICONS[icon] ?? SLUG_ICONS[slug] ?? 'helper';

// ---- Rate card ----------------------------------------------------------

export type Qtys = Record<string, number>;

export const itemCount = (q: Qtys) =>
  Object.values(q).reduce((n, v) => n + (v > 0 ? v : 0), 0);

export const clampQty = (s: Service, n: number) =>
  Math.min(s.max_qty, Math.max(0, n));

/** Fixed-task body for POST /pricing/quote, or null when nothing is chosen. */
export function buildFixedQuote(
  slug: string,
  qtys: Qtys,
): QuoteRequest | null {
  const items = Object.entries(qtys)
    .filter(([, qty]) => qty > 0)
    .map(([service_id, qty]) => ({ service_id, qty }));
  return items.length
    ? { category_slug: slug, mode: 'fixed', items }
    : null;
}

export function buildByTimeQuote(
  slug: string,
  service: Service | undefined,
  hours: number,
): QuoteRequest | null {
  if (!service || hours < service.min_qty) {
    return null;
  }
  return {
    category_slug: slug,
    mode: 'by_time',
    service_id: service.id,
    hours,
  };
}

export type FooterState =
  | { kind: 'empty' }
  | { kind: 'loading'; count: number }
  | { kind: 'error'; count: number }
  | { kind: 'ready'; count: number; totalPaise: number; surge: Text2 | null };

/** What the rate card footer shows for the current selection. */
export function footerState(input: {
  count: number;
  loading: boolean;
  error: boolean;
  quote: Quote | null;
}): FooterState {
  const { count, loading, error, quote } = input;
  if (count === 0) {
    return { kind: 'empty' };
  }
  if (loading) {
    return { kind: 'loading', count };
  }
  if (error || !quote) {
    return { kind: 'error', count };
  }
  return {
    kind: 'ready',
    count,
    totalPaise: quote.total_paise,
    surge: quote.surge?.label ?? null,
  };
}

export const unitLabelKey = (unit: Service['unit']) => `catalog.unit.${unit}`;

export { pick };
