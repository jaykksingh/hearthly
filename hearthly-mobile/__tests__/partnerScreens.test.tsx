import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import '@/shared/i18n';
import { demoFlags } from '@/config/demo';
import { signOut, startSession } from '@/features/auth/session';
import {
  callsTo,
  clearDevice,
  fail,
  mockApi,
  ok,
  partner,
  profile,
  session,
} from '../test-utils/mockApi';
import PartnerHomeScreen from '../src/features/partner/home/HomeScreen';
import JobsScreen from '../src/features/partner/jobs/JobsScreen';
import EarningsScreen from '../src/features/partner/earnings/EarningsScreen';
import ProfileScreen from '../src/features/partner/profile/ProfileScreen';
import EditDetailsScreen from '../src/features/partner/profile/EditDetailsScreen';
import OfferScreen from '../src/features/partner/jobs/OfferScreen';
import JobDetailScreen from '../src/features/partner/jobs/JobDetailScreen';
import CallOffScreen from '../src/features/partner/jobs/CallOffScreen';
import AvailabilityScreen from '../src/features/partner/jobs/AvailabilityScreen';

jest.mock('@/features/common/LogoutButton', () => () => null);
type R = ReactTestRenderer.ReactTestRenderer;
const mounted: R[] = [];
const Stack = createNativeStackNavigator<any>();

const mount = async (
  component: React.ComponentType<any>,
  params?: object,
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

const press = async (r: R, props: object) => {
  await ReactTestRenderer.act(async () => {
    r.root.findByProps(props).props.onPress();
  });
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  demoFlags.offline = false;
});
afterEach(async () => {
  await ReactTestRenderer.act(async () => {
    mounted.splice(0).forEach(r => r.unmount());
  });
  jest.useRealTimers();
});

const advance = (ms: number) =>
  ReactTestRenderer.act(async () => {
    jest.advanceTimersByTime(ms);
  });

describe('partner tabs and job screens', () => {
  it('Home shows the greeting, today and live offers', async () => {
    const r = await mount(PartnerHomeScreen);
    const s = texts(r);
    expect(s).toContain('Ramesh');
    expect(s).toContain('Ceiling fan fitting, 2 fans');
    expect(s).toContain('₹1,298');
  });

  it('Home online toggle is saved by the API; offline hides the offers', async () => {
    await clearDevice();
    const worker = partner({ status: 'approved', online: true });
    await startSession({
      session: session(1),
      user: { id: worker.user_id, phone: '+918888888888' },
      profile: profile({ id: worker.user_id, role: 'partner' }),
      partner: worker,
    });
    let up = true;
    const fetchMock = mockApi({
      'POST /partner/online': ({ body }) =>
        up
          ? ok({ ...worker, online: body.online })
          : fail(500, 'INTERNAL_SERVER_ERROR'),
    });
    const r = await mount(PartnerHomeScreen);
    const flip = (v: boolean) =>
      ReactTestRenderer.act(async () => {
        r.root.findByProps({ testID: 'online-toggle' }).props.onValueChange(v);
      });
    await flip(false);
    expect(callsTo(fetchMock, 'POST', '/partner/online')[0].body).toEqual({
      online: false,
    });
    expect(r.root.findAllByProps({ testID: 'offer-offer-1' }).length).toBe(0);
    expect(texts(r)).toContain('You are offline');
    // A failed change goes back to what the API has, and says so.
    up = false;
    await flip(true);
    expect(texts(r)).toContain('You are offline');
    expect(texts(r)).toContain('We could not change your status');
    await ReactTestRenderer.act(async () => {
      await signOut();
    });
  });

  it('Home declining an offer removes it', async () => {
    const r = await mount(PartnerHomeScreen);
    const card = r.root.findByProps({ testID: 'offer-offer-1' });
    const decline = card.findAll(
      n =>
        typeof n.props.onPress === 'function' &&
        n
          .findAll(c => (c.type as unknown) === 'Text')
          .some(c => c.children.join('').includes('Decline')),
    )[0];
    await ReactTestRenderer.act(async () => {
      decline.props.onPress();
    });
    expect(r.root.findAllByProps({ testID: 'offer-offer-1' }).length).toBe(0);
    expect(texts(r)).toContain('Switchboard repair');
  });

  it('Jobs switches between upcoming and done', async () => {
    const r = await mount(JobsScreen);
    expect(texts(r)).toContain('Ceiling fan fitting, 2 fans');
    await ReactTestRenderer.act(async () => {
      r.root.findByProps({ testID: 'jobs-tabs' }).props.onChange('done');
    });
    expect(texts(r)).toContain('MCB replacement, 2');
    expect(texts(r)).toContain('Tap repair, 1 tap');
  });

  it('Earnings renders', async () => {
    const r = await mount(EarningsScreen);
    expect(texts(r).length).toBeGreaterThan(0);
  });

  it('Profile shows details, badges, documents and the expiring alert', async () => {
    const r = await mount(ProfileScreen);
    const s = texts(r);
    expect(s).toContain('Ramesh Kumar');
    expect(s).toContain('Electrician');
    r.root.findByProps({ testID: 'doc-alert-police_verification' });
    r.root.findByProps({ testID: 'doc-aadhaar' });
  });

  it('Profile shows the offline state when flagged', async () => {
    demoFlags.offline = true;
    const r = await mount(ProfileScreen);
    r.root.findByProps({ testID: 'offline-state' });
  });

  it('Edit details locks the trade once approved', async () => {
    const r = await mount(EditDetailsScreen);
    r.root.findByProps({ testID: 'trade-locked' });
  });

  it('Offer shows the payout and counts down, then expires', async () => {
    const r = await mount(OfferScreen, { offerId: 'offer-1' });
    expect(texts(r)).toContain('₹498');
    r.root.findByProps({ testID: 'offer-accept' });
    await advance(46000);
    expect(r.root.findAllByProps({ testID: 'offer-accept' }).length).toBe(0);
  });

  it('Job detail shows address, gate code and call off', async () => {
    const r = await mount(JobDetailScreen, { assignmentId: 'asg-1' });
    expect(texts(r)).toContain('Gaur City 2');
    expect(texts(r)).toContain('7305');
    r.root.findByProps({ testID: 'job-call-off' });
  });

  it('Job detail for a canceled job hides address and gate code', async () => {
    const r = await mount(JobDetailScreen, { assignmentId: 'asg-4' });
    expect(r.root.findAllByProps({ testID: 'gate-code' }).length).toBe(0);
  });

  it('Call off needs a reason, then confirms', async () => {
    const r = await mount(CallOffScreen, { assignmentId: 'asg-1' });
    r.root.findByProps({ testID: 'calloff-warning' });
    await press(r, { testID: 'reason-sick' });
    await press(r, { testID: 'calloff-send' });
    expect(r.root.findAllByProps({ testID: 'calloff-send' }).length).toBe(0);
  });

  it('Availability saves valid hours locally', async () => {
    const r = await mount(AvailabilityScreen);
    await press(r, { testID: 'availability-save' });
    r.root.findByProps({ testID: 'availability-saved' });
  });
});
