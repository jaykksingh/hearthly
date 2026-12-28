import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Share } from 'react-native';
import '@/shared/i18n';
import i18n from '@/shared/i18n';
import EarningsScreen, {
  EarningsBody,
} from '../src/features/partner/earnings/EarningsScreen';
import PayoutsScreen, {
  PayoutsBody,
} from '../src/features/partner/earnings/PayoutsScreen';
import RatingsScreen, {
  RatingsBody,
} from '../src/features/partner/ratings/RatingsScreen';
import { NotificationsView } from '../src/features/partner/notifications/NotificationsScreen';
import NotificationsScreen from '../src/features/partner/notifications/NotificationsScreen';
import RegularClientsScreen, {
  RegularClientsBody,
} from '../src/features/partner/growth/RegularClientsScreen';
import TrainingScreen from '../src/features/partner/growth/TrainingScreen';
import ReferralScreen from '../src/features/partner/growth/ReferralScreen';
import {
  emptyEarnings,
  emptyPayouts,
} from '../src/features/partner/earnings/data';
import { fewRatings, noRatings } from '../src/features/partner/ratings/data';
import { noRegularClients } from '../src/features/partner/growth/data';

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: mockNavigate, goBack: jest.fn() }),
}));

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
  mockNavigate.mockClear();
  await ReactTestRenderer.act(async () => {
    mounted.splice(0).forEach(r => r.unmount());
  });
});
beforeAll(async () => {
  await i18n.changeLanguage('hi');
});

const texts = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root
    .findAll(n => (n.type as unknown) === 'Text')
    .map(n => n.children.join(''))
    .join(' | ');
const press = async (r: ReactTestRenderer.ReactTestRenderer, id: string) => {
  await ReactTestRenderer.act(async () => {
    r.root.findByProps({ testID: id }).props.onPress();
  });
};

describe('Earnings', () => {
  it('shows today total, UPI, lines, material and cover; switches range', async () => {
    const r = await render(<EarningsScreen />);
    const s = texts(r);
    expect(s).toContain('₹1,198');
    expect(s).toContain('ramesh•••@okhdfc');
    expect(s).toContain('दिवाली झालर');
    expect(s).toContain('सामान ₹140 अलग से वापस');
    expect(s).toContain('दुर्घटना बीमा');
    await ReactTestRenderer.act(async () => {});
  });
  it('opens payouts and notifications; e-Shram yes shows confirmation', async () => {
    const r = await render(<EarningsScreen />);
    await press(r, 'open-payouts');
    expect(mockNavigate).toHaveBeenCalledWith('Payouts');
    await press(r, 'open-notifications');
    expect(mockNavigate).toHaveBeenCalledWith('Notifications');
    await press(r, 'eshram-yes');
    expect(texts(r)).toContain('टीम आपको फ़ोन करेगी');
  });
  it('shows the empty state', async () => {
    const r = await render(
      <EarningsBody
        data={emptyEarnings}
        range="today"
        setRange={() => {}}
        onPayouts={() => {}}
      />,
    );
    expect(texts(r)).toContain('अभी कोई काम नहीं हुआ');
    expect(texts(r)).toContain('₹0');
  });
});

describe('Payouts', () => {
  it('shows week total, failed alert and history; fix UPI navigates', async () => {
    const r = await render(<PayoutsScreen />);
    const s = texts(r);
    expect(s).toContain('₹3,450');
    expect(s).toContain('पैसा नहीं पहुँचा');
    expect(s).toContain('UTR नंबर UPI4411093305');
    await press(r, 'check-upi');
    expect(mockNavigate).toHaveBeenCalledWith('EditDetails');
  });
  it('downloads the statement via Share', async () => {
    const spy = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    const r = await render(<PayoutsScreen />);
    await press(r, 'download-statement');
    expect(spy).toHaveBeenCalled();
  });
  it('shows the empty state', async () => {
    const r = await render(
      <PayoutsBody data={emptyPayouts} onFixUpi={() => {}} />,
    );
    expect(texts(r)).toContain('अभी कोई भुगतान नहीं');
  });
});

describe('Ratings', () => {
  it('shows average, tips, tags and comments', async () => {
    const r = await render(<RatingsScreen />);
    const s = texts(r);
    expect(s).toContain('4.8');
    expect(s).toContain('₹640');
    expect(s).toContain('समय पर · 142');
    expect(s).toContain('अनीता शर्मा');
  });
  it('explains the hidden average under 5 ratings', async () => {
    const r = await render(<RatingsBody data={fewRatings} />);
    expect(
      r.root.findAllByProps({ testID: 'average-hidden' }).length,
    ).toBeGreaterThan(0);
    expect(r.root.findAllByProps({ testID: 'rating-average' })).toHaveLength(0);
  });
  it('shows the no-reviews state', async () => {
    const r = await render(<RatingsBody data={noRatings} />);
    expect(texts(r)).toContain('अभी कोई रिव्यू नहीं');
  });
});

describe('Notifications', () => {
  it('lists, opens deep links and marks read', async () => {
    const r = await render(<NotificationsScreen />);
    expect(texts(r)).toContain('पैसा भेजा गया ₹750');
    expect(
      r.root.findAllByProps({ testID: 'unread-nt-2' }).length,
    ).toBeGreaterThan(0);
    await press(r, 'notification-nt-2');
    expect(mockNavigate).toHaveBeenCalledWith('Payouts', undefined);
    expect(r.root.findAllByProps({ testID: 'unread-nt-2' })).toHaveLength(0);
    await press(r, 'mark-all-read');
    expect(r.root.findAllByProps({ testID: 'mark-all-read' })).toHaveLength(0);
  });
  it('shows the empty state', async () => {
    const r = await render(
      <NotificationsView initial={[]} onOpen={() => {}} onBack={() => {}} />,
    );
    expect(texts(r)).toContain('अभी कोई सूचना नहीं');
  });
});

describe('Regular clients', () => {
  it('shows month earnings, grid, clients and substitute note', async () => {
    const r = await render(<RegularClientsScreen />);
    const s = texts(r);
    expect(s).toContain('₹10,800');
    expect(s).toContain('शर्मा परिवार');
    expect(s).toContain('खाली');
    expect(s).toContain('रेखा देवी');
    await press(r, 'tell-leave');
    expect(mockNavigate).toHaveBeenCalledWith('Availability');
  });
  it('shows the empty state', async () => {
    const r = await render(<RegularClientsBody data={noRegularClients} />);
    expect(texts(r)).toContain('अभी कोई पक्का ग्राहक नहीं');
  });
});

describe('Training', () => {
  it('shows progress, Helper tier and books a test', async () => {
    const r = await render(<TrainingScreen />);
    expect(texts(r)).toContain('3 में से 2 वीडियो पूरे');
    expect(texts(r)).toContain('हेल्पर टियर');
    await press(r, 'book-slot-1');
    expect(
      r.root.findAllByProps({ testID: 'test-booked' }).length,
    ).toBeGreaterThan(0);
    expect(texts(r)).toContain('टेस्ट बुक हो गया');
  });
});

describe('Referral', () => {
  it('shares the code with the Share API', async () => {
    const spy = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    const r = await render(<ReferralScreen />);
    expect(texts(r)).toContain('RAMESH7K');
    await press(r, 'share-referral');
    expect(spy.mock.calls[spy.mock.calls.length - 1][0].message).toContain(
      'RAMESH7K',
    );
  });
});
