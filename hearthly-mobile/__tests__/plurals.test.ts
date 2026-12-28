/**
 * Hermes on Android ships no Intl.PluralRules, so i18next cannot pick
 * `_one` / `_other` keys there unless index.js loads the `intl-pluralrules`
 * polyfill. Reproduce that environment and check plurals still resolve.
 */
import i18next from 'i18next';

declare const process: { cwd(): string };
import en from '@/shared/i18n/en';
import hi from '@/shared/i18n/hi';

describe('plurals without native Intl.PluralRules (Hermes)', () => {
  const original = Intl.PluralRules;

  beforeAll(() => {
    // @ts-expect-error simulate Hermes
    delete Intl.PluralRules;
    jest.isolateModules(() => {
      require('intl-pluralrules');
    });
  });

  afterAll(() => {
    (Intl as { PluralRules: typeof original }).PluralRules = original;
  });

  it('index.js loads the polyfill', () => {
    const fs = require('fs');
    const path = require('path');
    const src: string = fs.readFileSync(
      path.join(process.cwd(), 'index.js'),
      'utf8',
    );
    expect(src).toMatch(/import 'intl-pluralrules'/);
  });

  it('resolves singular and plural forms in en and hi', async () => {
    expect(typeof Intl.PluralRules).toBe('function');
    const i = i18next.createInstance();
    await i.init({
      lng: 'en',
      resources: { en: { translation: en }, hi: { translation: hi } },
    });
    expect(i.t('home.festivalSub', { count: 1, date: 'Dec 9' })).toBe(
      '1 pack, until Dec 9',
    );
    expect(i.t('home.festivalSub', { count: 3, date: 'Dec 9' })).toBe(
      '3 packs, until Dec 9',
    );
    expect(i.t('catalog.footer.hours', { count: 1 })).toBe('1 hour');
    expect(i.t('otp.invalid', { count: 1 })).toMatch(/1 try left/);
    expect(i.t('otp.invalid', { count: 4 })).toMatch(/4 tries left/);
    await i.changeLanguage('hi');
    expect(i.t('catalog.footer.hours', { count: 1 })).toBe('1 घंटा');
    expect(i.t('catalog.footer.hours', { count: 2 })).toBe('2 घंटे');
  });
});
