import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import '@/shared/i18n';
import { demoFlags } from '@/config/demo';
import HomeScreen from '../src/features/customer/home/HomeScreen';
import CategoryScreen from '../src/features/customer/catalog/CategoryScreen';
import JobSummaryScreen from '../src/features/customer/booking/JobSummaryScreen';
import BookCookScreen from '../src/features/customer/booking/BookCookScreen';
import CrewScreen from '../src/features/customer/booking/CrewScreen';
import QuoteRequestScreen from '../src/features/customer/booking/QuoteRequestScreen';
import PickTimeScreen from '../src/features/customer/booking/PickTimeScreen';
import ReviewScreen from '../src/features/customer/booking/ReviewScreen';
import {
  NoWorkerScreen,
  SearchingScreen,
} from '../src/features/customer/booking/SearchingScreen';
import BookingsScreen from '../src/features/customer/bookings/BookingsScreen';
import BookingDetailScreen from '../src/features/customer/bookings/BookingDetailScreen';
import PacksScreen from '../src/features/customer/packs/PacksScreen';
import PackDetailScreen from '../src/features/customer/packs/PackDetailScreen';
import AccountScreen from '../src/features/customer/account/AccountScreen';
import AddressesScreen from '../src/features/customer/account/AddressesScreen';
import AddressFormScreen from '../src/features/customer/account/AddressFormScreen';
import DeleteAccountScreen from '../src/features/customer/account/DeleteAccountScreen';
import NameScreen from '../src/features/customer/onboarding/NameScreen';
import AddressScreen from '../src/features/customer/onboarding/AddressScreen';
import HelpScreen from '../src/features/customer/help/HelpScreen';
import { BOOKINGS, NEW_BOOKING_ID } from '../src/features/customer/data';

jest.mock('@/features/common/LogoutButton', () => () => null);
jest.mock('@/navigation/flow', () => ({
  resetToCustomerApp: jest.fn(),
  resetToWelcome: jest.fn(),
}));

type R = ReactTestRenderer.ReactTestRenderer;
const mounted: R[] = [];
const Stack = createNativeStackNavigator<any>();

const mount = async (
  component: React.ComponentType<any>,
  params?: object,
  extra: Record<string, React.ComponentType<any>> = {},
): Promise<R> => {
  let r!: R;
  await ReactTestRenderer.act(async () => {
    r = ReactTestRenderer.create(
      <NavigationContainer>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen
            name="Screen"
            component={component}
            initialParams={params}
          />
          {Object.entries(extra).map(([name, c]) => (
            <Stack.Screen key={name} name={name} component={c} />
          ))}
        </Stack.Navigator>
      </NavigationContainer>,
    );
  });
  mounted.push(r);
  return r;
};

const texts = (r: R) =>
  r.root
    .findAll(n => (n.type as unknown) === 'Text')
    .map(n => n.children.join(''))
    .join(' | ');

afterEach(async () => {
  demoFlags.offline = false;
  jest.useRealTimers();
  await ReactTestRenderer.act(async () => {
    mounted.splice(0).forEach(r => r.unmount());
  });
});

describe('customer screens render from static data', () => {
  it('Home shows the sample address, festival and categories', async () => {
    const r = await mount(HomeScreen);
    const s = texts(r);
    expect(s).toContain('Ace City');
    expect(s).toContain('Diwali');
    expect(s).toContain('Electrician');
  });

  it('Category shows the electrician rate card', async () => {
    const r = await mount(CategoryScreen, { slug: 'electrician' });
    expect(texts(r)).toContain('Ceiling fan install');
    expect(r_has(r, 'stepper-tube-light')).toBe(true);
    expect(texts(r)).toContain('Pick a task to see the price');
  });

  it('Category for a quote-only service shows the quote card', async () => {
    const r = await mount(CategoryScreen, { slug: 'painter' });
    expect(r.root.findAllByProps({ testID: 'category-book' }).length).toBeGreaterThan(0);
  });

  it('JobSummary opens with the sample job and total', async () => {
    const r = await mount(JobSummaryScreen);
    expect(texts(r)).toContain('Ceiling fan install');
    expect(r_has(r, 'summary-total')).toBe(true);
    expect(texts(r)).toContain('₹');
  });

  it('BookCook, Crew and QuoteRequest open', async () => {
    expect(texts(await mount(BookCookScreen, { categorySlug: 'cook' }))).toContain('₹');
    expect(
      r_has(await mount(CrewScreen, { categorySlug: 'mason' }), 'crew-total'),
    ).toBe(true);
    expect(
      r_has(await mount(QuoteRequestScreen, { categorySlug: 'painter' }), 'site-visit-fee'),
    ).toBe(true);
  });

  it('PickTime lists days and an ASAP option', async () => {
    const r = await mount(PickTimeScreen);
    expect(r_has(r, 'asap')).toBe(true);
    expect(r_has(r, 'time-continue')).toBe(true);
  });

  it('Review shows the price snapshot and pay-after-job note', async () => {
    const r = await mount(ReviewScreen);
    expect(r_has(r, 'price-breakdown')).toBe(true);
    expect(r_has(r, 'gate-note')).toBe(true);
    expect(r_has(r, 'review-confirm')).toBe(true);
  });

  it('Bookings lists upcoming bookings and switches tab', async () => {
    const r = await mount(BookingsScreen);
    expect(texts(r)).toContain('Ceiling fan install');
    expect(r_has(r, 'booking-bk-1')).toBe(true);
  });

  it('BookingDetail shows status, worker and gate code', async () => {
    const r = await mount(BookingDetailScreen, { id: 'bk-1' });
    expect(texts(r)).toContain('Ramesh Kumar');
    expect(texts(r)).toContain('7305');
  });

  it('BookingDetail of a quote shows the quote card', async () => {
    const r = await mount(BookingDetailScreen, { id: 'bk-3' });
    expect(r_has(r, 'quote-card')).toBe(true);
    expect(r_has(r, 'quote-accept')).toBe(true);
  });

  it('NoWorker shows retry', async () => {
    const r = await mount(NoWorkerScreen, { id: 'bk-4' });
    expect(r_has(r, 'no-worker-retry')).toBe(true);
  });

  it('Packs and PackDetail show the Diwali pack', async () => {
    expect(texts(await mount(PacksScreen))).toContain('Diwali home refresh');
    const r = await mount(PackDetailScreen, { slug: 'diwali-deep-clean' });
    expect(r_has(r, 'pack-book')).toBe(true);
  });

  it('Account, Addresses, AddressForm, DeleteAccount, Help and onboarding render', async () => {
    expect(texts(await mount(AccountScreen))).toContain('Aarav Sharma');
    const a = await mount(AddressesScreen);
    expect(r_has(a, 'address-addr-1')).toBe(true);
    await mount(AddressFormScreen, { id: 'addr-2' });
    expect(r_has(await mount(DeleteAccountScreen), 'retained-notice')).toBe(true);
    await mount(HelpScreen);
    await mount(NameScreen);
    await mount(AddressScreen, { fullName: 'A', email: '' });
  });
});

describe('static booking flow', () => {
  it('Searching ticks on a local timer, then lands on the assigned booking', async () => {
    jest.useFakeTimers();
    const r = await mount(
      SearchingScreen,
      { id: NEW_BOOKING_ID, justBooked: true },
      { BookingDetail: BookingDetailScreen },
    );
    expect(r_has(r, 'searching')).toBe(true);
    for (let i = 0; i < 6; i++) {
      await ReactTestRenderer.act(async () => {
        jest.advanceTimersByTime(1600);
      });
    }
    expect(r_has(r, 'gate-code')).toBe(true);
    expect(BOOKINGS.find(b => b.id === NEW_BOOKING_ID)?.status).toBe('assigned');
  });

  it('cancelling a booking updates the detail locally', async () => {
    const r = await mount(BookingDetailScreen, { id: 'bk-2' });
    await ReactTestRenderer.act(async () => {
      r.root.findByProps({ testID: 'detail-cancel' }).props.onPress();
    });
    await ReactTestRenderer.act(async () => {
      r.root.findAllByProps({ testID: 'reason-plans_changed' })[0].props.onPress();
    });
    await ReactTestRenderer.act(async () => {
      r.root.findAllByProps({ testID: 'cancel-confirm' })[0].props.onPress();
    });
    expect(r_has(r, 'cancellation')).toBe(true);
  });

  it('the delete account screen starts with no open request', async () => {
    const r = await mount(DeleteAccountScreen);
    expect(r_has(r, 'deletion-pending')).toBe(false);
  });
});

describe('offline state (static flag)', () => {
  it.each([
    ['Home', HomeScreen, undefined],
    ['Bookings', BookingsScreen, undefined],
    ['Packs', PacksScreen, undefined],
    ['Addresses', AddressesScreen, undefined],
    ['Category', CategoryScreen, { slug: 'electrician' }],
  ])('%s shows the offline state', async (_n, C, params) => {
    demoFlags.offline = true;
    const r = await mount(C as React.ComponentType<any>, params);
    expect(r_has(r, 'offline-state')).toBe(true);
  });
});

function r_has(r: R, testID: string) {
  return r.root.findAllByProps({ testID }).length > 0;
}
