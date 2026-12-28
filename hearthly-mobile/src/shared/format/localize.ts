import type { Language } from '@/types';

/**
 * Proper nouns in the static sample data are written in English. On Hindi
 * screens they must not leak, so people and places have a Devanagari form.
 * The real data will carry both; this keeps the static UI honest until then.
 */
const HI_WORDS: Record<string, string> = {
  Ramesh: 'रमेश',
  Kumar: 'कुमार',
  Anita: 'अनीता',
  Sharma: 'शर्मा',
  Sunita: 'सुनीता',
  Rekha: 'रेखा',
  Devi: 'देवी',
  Gaur: 'गौर',
  City: 'सिटी',
  Greater: 'ग्रेटर',
  Noida: 'नोएडा',
  West: 'वेस्ट',
  Tower: 'टावर',
  Sector: 'सेक्टर',
  Rajiv: 'राजीव',
  Mehta: 'मेहता',
  Neha: 'नेहा',
  Gupta: 'गुप्ता',
};

/** "Ramesh Kumar" -> "रमेश कुमार" in Hindi; unchanged in English. */
export function localizeProper(text: string, lang: Language): string {
  if (lang !== 'hi' || !text) {
    return text;
  }
  return text
    .split(/(\s+|,)/)
    .map(w => HI_WORDS[w] ?? w)
    .join('');
}
