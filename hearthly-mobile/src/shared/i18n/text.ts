import type { Language, Text2 } from '@/types';

/** Picks the current language of a `{en,hi}` text, falling back to `en`. */
export function pick(t: Text2 | null | undefined, lang: Language | string) {
  if (!t) {
    return '';
  }
  const v = lang === 'hi' ? t.hi : t.en;
  return v && v.trim() ? v : t.en;
}
