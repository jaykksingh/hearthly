import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import '@/shared/i18n';
import PriceBreakdown from '../src/features/customer/booking/PriceBreakdown';
import { PackPrice, PackSlots } from '../src/features/customer/packs/PackParts';
import CancelSheet from '../src/features/customer/bookings/CancelSheet';
import { PACKS } from '../src/features/customer/data';
import type { Booking, BookingPrice, CancelPolicy } from '../src/types';

const mounted: ReactTestRenderer.ReactTestRenderer[] = [];
const render = async (el: React.ReactElement) => {
  let r!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    r = ReactTestRenderer.create(el);
  });
  mounted.push(r);
  return r;
};
afterEach(async () => {
  await ReactTestRenderer.act(async () => {
    mounted.splice(0).forEach(r => r.unmount());
  });
});

const texts = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root
    .findAll(n => (n.type as unknown) === 'Text')
    .map(n => n.children.join(''))
    .join(' | ');

const t = (en: string) => ({ en, hi: en });
const price: BookingPrice = {
  line_items: [
    { service_id: 's', name: t('Ceiling fan install'), qty: 2, unit: 'item', unit_price_paise: 23000, amount_paise: 46000 },
  ],
  subtotal_paise: 46000,
  surge: { pct: 15, label: t('Saturday demand +15%') },
  convenience_fee_paise: 4900,
  site_visit_fee_paise: 0,
  site_visit_credit_paise: 0,
  total_paise: 50900,
  currency: 'INR',
  priced_at: null,
};

describe('review price block', () => {
  it('shows lines, surge, fee and the snapshot total', async () => {
    const r = await render(<PriceBreakdown price={price} />);
    const s = texts(r);
    expect(s).toContain('Ceiling fan install × 2');
    expect(s).toContain('₹460');
    expect(s).toContain('Saturday demand +15%');
    expect(s).toContain('₹49');
    expect(s).toContain('₹509');
  });
  it('shows the site visit credit and no total for a quote request', async () => {
    const r = await render(
      <PriceBreakdown
        quotePending
        price={{ ...price, line_items: [], subtotal_paise: null, total_paise: null, surge: null, site_visit_fee_paise: 9900 }}
      />,
    );
    const s = texts(r);
    expect(s).toContain('₹99');
    expect(s).toContain('After the quote');
  });
});

describe('pack slots and surge price', () => {
  const surged = {
    ...PACKS[0],
    surge: { pct: 15, label: t('Saturday demand +15%') },
    price_with_surge_paise: 114885,
  };
  it('disables the sold-out day only', async () => {
    const pack = PACKS[0];
    const onSelect = jest.fn();
    const r = await render(<PackSlots pack={pack} onSelect={onSelect} />);
    const full = r.root.findByProps({ testID: `slot-${pack.slots[2].date}` });
    const open = r.root.findByProps({ testID: `slot-${pack.slots[1].date}` });
    expect(full.props.accessibilityState.disabled).toBe(true);
    expect(open.props.accessibilityState.disabled).toBe(false);
    expect(texts(r)).toContain('Full');
    expect(texts(r)).toContain('11 left');
  });
  it('shows the surged price with the surge pill', async () => {
    const r = await render(<PackPrice pack={surged} />);
    expect(texts(r)).toContain('₹1,148.85');
    expect(texts(r)).toContain('Saturday demand +15%');
  });
});

describe('cancel sheet', () => {
  const open = async (policy: CancelPolicy) =>
    render(
      <CancelSheet
        booking={{ id: 'b1', status: 'assigned', cancel_policy: policy } as Booking}
        visible
        onClose={() => {}}
        onCanceled={() => {}}
      />,
    );
  const base = { reasons: [{ code: 'plans_changed', label: t('My plans changed') }], message: t('msg') };

  it('shows Free cancel before assignment', async () => {
    const r = await open({ ...base, free: true, fee_paise: 0, fee_label: 'free' });
    expect(r.root.findAllByProps({ testID: 'cancel-free' }).length).toBeGreaterThan(0);
    expect(r.root.findAllByProps({ testID: 'cancel-fee' })).toHaveLength(0);
    expect(texts(r)).toContain('Free to cancel');
  });
  it('shows the fee after assignment, with Keep booking offered first', async () => {
    const r = await open({ ...base, free: false, fee_paise: 5000, fee_label: '[FEE]' });
    expect(r.root.findAllByProps({ testID: 'cancel-fee' }).length).toBeGreaterThan(0);
    const s = texts(r);
    expect(s).toContain('Cancellation fee ₹50');
    expect(s.indexOf('Keep booking')).toBeLessThan(s.indexOf('Cancel and pay ₹50'));
    // Confirm stays off until a reason is picked.
    const confirm = r.root.findAllByProps({ testID: 'cancel-confirm' })[0];
    expect(confirm.props.disabled).toBe(true);
  });
});
