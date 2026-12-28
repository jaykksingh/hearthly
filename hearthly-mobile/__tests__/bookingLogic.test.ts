import {
  canConfirm,
  cancelView,
  crewPerDay,
  crewTotal,
  crewValid,
  firstOpenPackDate,
  groupByPeriod,
  monthlyEstimate,
  packPrice,
  packSlotView,
  priceView,
} from '../src/features/customer/booking/logic';
import { crewRates } from '../src/features/customer/booking/CrewScreen';
import { startDays } from '../src/features/customer/bookings/QuoteCard';
import { getCategory, PACKS } from '../src/features/customer/data';
import { quoteFor, saturdaySurge } from '../src/features/customer/booking/pricing';
import { SEARCH_TICKS, SEARCH_TICK_MS } from '../src/features/customer/booking/logic';
import type { BookingPrice, CancelPolicy, Slot } from '../src/types';

const t = (en: string) => ({ en, hi: en });

const price = (over: Partial<BookingPrice> = {}): BookingPrice => ({
  line_items: [
    {
      service_id: 'svc-fan',
      name: t('Ceiling fan install'),
      qty: 2,
      unit: 'item',
      unit_price_paise: 23000,
      amount_paise: 46000,
    },
  ],
  subtotal_paise: 46000,
  surge: { pct: 15, label: t('Saturday demand +15%') },
  convenience_fee_paise: 4900,
  site_visit_fee_paise: 0,
  site_visit_credit_paise: 0,
  total_paise: 50900,
  currency: 'INR',
  priced_at: '2026-11-14T04:00:00.000Z',
  ...over,
});

describe('review and confirm: price display comes from the snapshot', () => {
  it('shows the frozen figures as given, even if they do not add up', () => {
    const v = priceView(price({ total_paise: 77700 }));
    expect(v.totalPaise).toBe(77700);
    expect(v.subtotalPaise).toBe(46000);
    expect(v.feePaise).toBe(4900);
    expect(v.surge?.pct).toBe(15);
    expect(v.lines[0]).toMatchObject({ qty: 2, amountPaise: 46000, included: false });
  });
  it('keeps pack contents as included lines', () => {
    const v = priceView(
      price({
        line_items: [
          { service_id: null, name: t('Pack'), qty: 1, unit: 'pack', unit_price_paise: 99900, amount_paise: 99900 },
          { service_id: 's', name: t('Mop'), qty: 4, unit: 'item', unit_price_paise: 0, amount_paise: 0, included_in_pack: true },
        ],
      }),
    );
    expect(v.lines.map(l => l.included)).toEqual([false, true]);
  });
  it('a quote request has no total and shows the site visit fee', () => {
    const v = priceView(
      price({
        line_items: [],
        subtotal_paise: null,
        total_paise: null,
        surge: null,
        site_visit_fee_paise: 9900,
      }),
    );
    expect(v.totalPaise).toBeNull();
    expect(v.visitFeePaise).toBe(9900);
  });
  it('blocks confirm for recurring plans only', () => {
    expect(canConfirm({ frequency: 'once' })).toBe(true);
    expect(canConfirm({ frequency: 'daily' })).toBe(false);
    expect(canConfirm({ frequency: 'weekdays' })).toBe(false);
    expect(canConfirm({ frequency: 'pick_days' })).toBe(false);
  });
});

describe('cancel fee preview rules', () => {
  const policy = (over: Partial<CancelPolicy>): CancelPolicy => ({
    free: true,
    fee_paise: 0,
    fee_label: 'free',
    reasons: [],
    message: t('m'),
    ...over,
  });
  it('is free before assignment', () => {
    expect(cancelView(policy({}))).toEqual({ kind: 'free' });
  });
  it('shows the fee after assignment', () => {
    expect(
      cancelView(policy({ free: false, fee_paise: 5000, fee_label: '[FEE]' })),
    ).toEqual({ kind: 'fee', feePaise: 5000 });
  });
  it('never invents a fee: free wins, and a zero fee is free', () => {
    expect(cancelView(policy({ free: true, fee_paise: 5000 }))).toEqual({ kind: 'free' });
    expect(cancelView(policy({ free: false, fee_paise: 0 }))).toEqual({ kind: 'free' });
  });
});

describe('finding a worker: fake progress', () => {
  it('ticks a few times before landing on the booking', () => {
    expect(SEARCH_TICKS).toBeGreaterThan(1);
    expect(SEARCH_TICK_MS).toBeGreaterThan(0);
  });
});

describe('crew total', () => {
  const rates = { skilledPaise: 90000, helperPaise: 60000 };
  it('is mason plus helpers per day, times days, plus fee', () => {
    expect(crewPerDay({ skilled: 1, helpers: 2 }, rates)).toBe(210000);
    expect(crewTotal({ skilled: 1, helpers: 2, days: 1 }, rates, 4900)).toBe(214900);
    expect(crewTotal({ skilled: 2, helpers: 1, days: 3 }, rates, 4900)).toBe(
      (180000 + 60000) * 3 + 4900,
    );
  });
  it('needs at least one mason and respects the caps', () => {
    expect(crewValid({ skilled: 0, helpers: 2, days: 1 })).toBe(false);
    expect(crewValid({ skilled: 1, helpers: 0, days: 1 })).toBe(true);
    expect(crewValid({ skilled: 21, helpers: 0, days: 1 })).toBe(false);
    expect(crewValid({ skilled: 1, helpers: 21, days: 1 })).toBe(false);
    expect(crewValid({ skilled: 1, helpers: 1, days: 6 })).toBe(false);
  });
  it('reads day rates from the rate card', () => {
    const r = crewRates(getCategory('mason')?.services);
    expect(r.skilled).toBe(120000);
    expect(r.helper).toBe(70000);
  });
});

describe('pack slot UI', () => {
  it('disables sold-out days and shows the count on open days', () => {
    expect(packSlotView({ date: '2026-11-14', remaining: 0 })).toMatchObject({
      disabled: true,
      state: 'full',
    });
    expect(packSlotView({ date: '2026-11-14', remaining: 5, sold_out: true }).disabled).toBe(true);
    expect(packSlotView({ date: '2026-11-14', remaining: 5 })).toMatchObject({
      disabled: false,
      state: 'left',
      remaining: 5,
    });
  });
  it('picks the first open date', () => {
    const [p] = PACKS;
    expect(firstOpenPackDate({ ...p, slots: [{ date: 'a', remaining: 0 }, { date: 'b', remaining: 2 }] })).toBe('b');
    expect(firstOpenPackDate({ ...p, slots: [{ date: 'a', remaining: 0 }] })).toBeNull();
  });
  it('shows the surge price before booking', () => {
    const [p] = PACKS;
    const surge = saturdaySurge('2026-11-14T05:00:00Z'); // a Saturday in IST
    expect(surge?.pct).toBe(15);
    const surged = { ...p, surge, price_with_surge_paise: 114885 };
    expect(packPrice(surged)).toEqual({ paise: 114885, surged: true, basePaise: 99900 });
    expect(packPrice({ ...p, surge: null, price_with_surge_paise: 99900 })).toMatchObject({ paise: 99900, surged: false });
  });
});

describe('slots and cook helpers', () => {
  it('groups by period in order', () => {
    const slot = (h: number, period: Slot['period']): Slot => ({
      start: `s${h}`,
      label: `${h}`,
      period,
      available: true,
      busy: false,
    });
    const g = groupByPeriod([slot(17, 'evening'), slot(9, 'morning'), slot(13, 'afternoon')]);
    expect(g.map(x => x.period)).toEqual(['morning', 'afternoon', 'evening']);
  });
  it('estimates the monthly cost as rate x hours x visits', () => {
    expect(monthlyEstimate(15000, 2, 'daily', [])).toBe(900000);
    expect(monthlyEstimate(15000, 2, 'weekdays', [])).toBe(660000);
    expect(monthlyEstimate(15000, 2, 'pick_days', [1, 3, 5])).toBe(15000 * 2 * 12);
    expect(monthlyEstimate(15000, 2, 'once', [])).toBe(0);
  });
  it('offers quote start days from the earliest start', () => {
    expect(startDays('2026-11-12', ['2026-11-10', '2026-11-12', '2026-11-13'])).toEqual([
      '2026-11-12',
      '2026-11-13',
    ]);
    expect(startDays(null, ['a'])).toEqual(['a']);
  });
});

describe('local quote', () => {
  it('prices a rate card selection with the convenience fee', () => {
    const q = quoteFor({
      category_slug: 'electrician',
      mode: 'fixed',
      items: [{ service_id: 'svc-fan-install', qty: 2 }],
    });
    expect(q.subtotal_paise).toBe(59800);
    expect(q.total_paise).toBe(64700);
  });
});
