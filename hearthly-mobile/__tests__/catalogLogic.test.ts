import {
  buildByTimeQuote,
  buildFixedQuote,
  categoryIcon,
  footerState,
  hasResults,
  itemCount,
  searchCatalog,
} from '../src/features/customer/catalog/logic';
import { CATEGORIES } from '../src/features/customer/data';
import { quoteFor } from '../src/features/customer/booking/pricing';
import { pick } from '../src/shared/i18n/text';
import { formatPaise } from '../src/shared/format';

const cats = CATEGORIES;

describe('local search (CUS-HOME-02)', () => {
  it('matches service names in English, case-insensitively', () => {
    const r = searchCatalog(cats, 'FAN');
    expect(r.services.map(s => s.service.slug)).toContain('fan-install');
  });
  it('matches Hindi service names', () => {
    const r = searchCatalog(cats, 'पंखा');
    expect(r.services.map(s => s.service.slug)).toEqual(['fan-install']);
  });
  it('matches category names in both languages', () => {
    expect(searchCatalog(cats, 'plumb').categories.map(c => c.slug)).toEqual([
      'plumber',
    ]);
    expect(searchCatalog(cats, 'प्लंबर').categories.map(c => c.slug)).toEqual([
      'plumber',
    ]);
  });
  it('returns nothing for blank or unknown queries', () => {
    expect(hasResults(searchCatalog(cats, '   '))).toBe(false);
    expect(hasResults(searchCatalog(cats, 'zzzz'))).toBe(false);
  });
  it('still finds categories when services are not loaded', () => {
    const bare = CATEGORIES.map(c => ({ ...c, services: undefined }));
    expect(searchCatalog(bare, 'cook').categories).toHaveLength(1);
    expect(searchCatalog(bare, 'fan').services).toHaveLength(0);
  });
});

describe('helpers', () => {
  it('maps contract icon names and falls back by slug', () => {
    expect(categoryIcon('zap', 'electrician')).toBe('electrician');
    expect(categoryIcon('unknown', 'mason')).toBe('mason');
  });
  it('falls back to English text', () => {
    expect(pick({ en: 'A', hi: '' }, 'hi')).toBe('A');
    expect(pick({ en: 'A', hi: 'अ' }, 'hi')).toBe('अ');
  });
  it('formats paise', () => {
    expect(formatPaise(29900)).toBe('₹299');
    expect(formatPaise(150050)).toBe('₹1,500.50');
  });
});

describe('quote footer state', () => {
  const quote = quoteFor({
    category_slug: 'electrician',
    mode: 'fixed',
    items: [{ service_id: 'svc-tube-light', qty: 2 }],
  });

  it('counts only positive quantities', () => {
    expect(itemCount({ a: 2, b: 0, c: 3 })).toBe(5);
  });
  it('is empty with nothing selected', () => {
    expect(footerState({ count: 0, loading: false, error: false, quote })).toEqual(
      { kind: 'empty' },
    );
  });
  it('shows loading while the debounced request is pending', () => {
    expect(
      footerState({ count: 2, loading: true, error: false, quote: null }),
    ).toEqual({ kind: 'loading', count: 2 });
  });
  it('shows error when the quote failed or is missing', () => {
    expect(
      footerState({ count: 2, loading: false, error: true, quote }).kind,
    ).toBe('error');
    expect(
      footerState({ count: 2, loading: false, error: false, quote: null }).kind,
    ).toBe('error');
  });
  it('is ready with the total and no surge off-peak', () => {
    const s = footerState({ count: 2, loading: false, error: false, quote });
    expect(s).toEqual({
      kind: 'ready',
      count: 2,
      totalPaise: 2 * 9900 + 4900,
      surge: null,
    });
  });
  it('carries the surge label when present', () => {
    const surged = {
      ...quote,
      surge: { pct: 15, label: { en: 'Evening demand +15%', hi: '' } },
    };
    const s = footerState({
      count: 1,
      loading: false,
      error: false,
      quote: surged,
    });
    expect(s.kind === 'ready' && s.surge?.en).toBe('Evening demand +15%');
  });
});

describe('quote requests', () => {
  it('builds a fixed request and skips zero quantities', () => {
    expect(buildFixedQuote('electrician', { a: 0 })).toBeNull();
    expect(buildFixedQuote('electrician', { a: 2, b: 0 })).toEqual({
      category_slug: 'electrician',
      mode: 'fixed',
      items: [{ service_id: 'a', qty: 2 }],
    });
  });
  it('builds a by-time request within min hours', () => {
    const svc = cats
      .find(c => c.slug === 'electrician')!
      .services!.find(s => s.mode === 'by_time')!;
    expect(buildByTimeQuote('electrician', svc, 0)).toBeNull();
    expect(buildByTimeQuote('electrician', svc, 2)).toMatchObject({
      mode: 'by_time',
      service_id: svc.id,
      hours: 2,
    });
  });
});
