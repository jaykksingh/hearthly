import en from '@/shared/i18n/en';
import hi from '@/shared/i18n/hi';
import { hasDevanagari } from '@/shared/theme';

const keys = (o: object, prefix = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) =>
    typeof v === 'object' && v !== null
      ? keys(v, `${prefix}${k}.`)
      : [`${prefix}${k}`],
  );

const flat = (o: object, prefix = ''): Record<string, string> =>
  Object.fromEntries(
    Object.entries(o).flatMap(([k, v]) =>
      typeof v === 'object' && v !== null
        ? Object.entries(flat(v, `${prefix}${k}.`))
        : [[`${prefix}${k}`, v as string]],
    ),
  );

describe('string catalogue (PLT-I18N-01)', () => {
  it('has the same keys in en and hi', () => {
    expect(keys(hi).sort()).toEqual(keys(en).sort());
  });
  it('keeps the same interpolation placeholders', () => {
    const e = flat(en);
    const h = flat(hi);
    const ph = (s: string) => (s.match(/{{\w+}}/g) ?? []).sort();
    Object.keys(e).forEach(k => {
      expect(ph(h[k])).toEqual(ph(e[k]));
    });
  });
  it('writes Hindi strings in Devanagari', () => {
    const h = flat(hi);
    const latinOnlyAllowed = [
      'language.english',
      'partner.language.subtitle',
      'partner.language.listenEnglish',
      'partner.upi.placeholder',
      'partner.upi.missing.upi',
      'partner.trade.exp.y1_3',
      'partner.trade.exp.y3_5',
      'partner.trade.exp.y5_10',
    ];
    Object.entries(h).forEach(([k, v]) => {
      if (!latinOnlyAllowed.includes(k)) {
        expect([k, hasDevanagari(v)]).toEqual([k, true]);
      }
    });
  });
});
