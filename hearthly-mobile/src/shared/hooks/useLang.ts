import { useTranslation } from 'react-i18next';
import { pick } from '@/shared/i18n/text';
import type { Language, Text2 } from '@/types';

/** Current language plus a picker for `{en,hi}` API text. */
export function useLang() {
  const { i18n } = useTranslation();
  const lang: Language = i18n.language === 'hi' ? 'hi' : 'en';
  return { lang, tx: (t: Text2 | null | undefined) => pick(t, lang) };
}
