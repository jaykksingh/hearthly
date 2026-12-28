import type { Language, Text2 } from '@/types';
import type { FaqItem, FaqTopic } from './types';

const pick = (t: Text2, lang: Language) => (lang === 'hi' ? t.hi : t.en) || t.en;

/** Every question whose text or answer contains the query (any case). */
export function searchFaqs(
  topics: FaqTopic[],
  query: string,
  lang: Language,
): FaqItem[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return [];
  }
  return topics
    .flatMap(t => t.items)
    .filter(
      i =>
        pick(i.q, lang).toLowerCase().includes(q) ||
        pick(i.a, lang).toLowerCase().includes(q),
    );
}

export const openTickets = <T extends { status: string }>(tickets: T[]) =>
  tickets.filter(t => t.status !== 'resolved').length;

export const MAX_REPORT_PHOTOS = 5;

export type ReportErrors = { category?: true; description?: true };

export function validateReport(input: {
  category: string | null;
  description: string;
}): ReportErrors {
  return {
    ...(input.category ? {} : { category: true as const }),
    ...(input.description.trim() ? {} : { description: true as const }),
  };
}
