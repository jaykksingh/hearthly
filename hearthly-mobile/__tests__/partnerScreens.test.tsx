import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import '@/shared/i18n';
import { demoFlags } from '@/config/demo';
import {
  goPartnerReview,
  resetToPartnerApp,
  resetToWelcome,
} from '@/navigation/flow';
import TradeScreen from '../src/features/partner/onboarding/TradeScreen';
import IdentityScreen from '../src/features/partner/onboarding/IdentityScreen';
import UpiScreen from '../src/features/partner/onboarding/UpiScreen';
import ReviewScreen from '../src/features/partner/ReviewScreen';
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
jest.mock('@/navigation/flow', () => ({
  goPartnerReview: jest.fn(),
  resetToPartnerApp: jest.fn(),
  resetToWelcome: jest.fn(),
}));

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

const pressText = async (r: R, label: string) => {
  const node = r.root.find(
    n =>
      typeof n.props.onPress === 'function' &&
      n
        .findAll(c => (c.type as unknown) === 'Text')
        .some(c => c.children.join('').includes(label)),
  );
  await ReactTestRenderer.act(async () => {
    node.props.onPress();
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

describe('partner onboarding', () => {
  it('Trade starts empty with Continue disabled', async () => {
    const r = await mount(TradeScreen);
    expect(texts(r)).toContain('Electrician');
    const cont = r.root.findAll(
      n => n.props.accessibilityState?.disabled === true,
    );
    expect(cont.length).toBeGreaterThan(0);
  });

  it('Identity walks DigiLocker, a selfie mismatch, a retake and a match', async () => {
    const r = await mount(IdentityScreen);
    await pressText(r, 'DigiLocker');
    expect(texts(r)).toContain('Waiting for DigiLocker…');
    await pressText(r, 'I am back from DigiLocker');
    expect(texts(r)).toContain('XXXX XXXX 4821');
    await pressText(r, 'Take a selfie');
    await pressText(r, 'Take photo');
    await advance(900);
    expect(texts(r)).toContain('did not match');
    await pressText(r, 'Retake');
    await pressText(r, 'Take photo');
    await advance(900);
    expect(texts(r)).toContain('Matched with your Aadhaar photo');
  });

  it('Identity shows the camera-denied state from the demo flag', async () => {
    demoFlags.cameraDenied = true;
    const r = await mount(IdentityScreen);
    await pressText(r, 'DigiLocker');
    await pressText(r, 'I am back from DigiLocker');
    await pressText(r, 'Take a selfie');
    expect(texts(r).toLowerCase()).toContain('camera');
    demoFlags.cameraDenied = false;
  });

  it('UPI check shows the verified bank name then submits to review', async () => {
    const r = await mount(UpiScreen);
    const input = r.root.findAll(n => n.props.placeholder !== undefined)[0];
    await ReactTestRenderer.act(async () => {
      input.props.onChangeText('ramesh@okbank');
    });
    await pressText(r, 'Check');
    expect(texts(r)).toContain('Ramesh Kumar');
    await pressText(r, 'Submit');
    expect(goPartnerReview).toHaveBeenCalled();
  });

  it('UPI rejects a malformed id', async () => {
    const r = await mount(UpiScreen);
    const input = r.root.findAll(n => n.props.placeholder !== undefined)[0];
    await ReactTestRenderer.act(async () => {
      input.props.onChangeText('ramesh');
    });
    await pressText(r, 'Check');
    expect(goPartnerReview).not.toHaveBeenCalled();
    expect(texts(r).toLowerCase()).toContain('upi');
  });

  it('Review starts under review, a refresh approves, then goes home', async () => {
    const r = await mount(ReviewScreen);
    expect(texts(r)).toContain('Application submitted');
    await pressText(r, 'Check status');
    await advance(800);
    expect(texts(r)).toContain('You are approved');
    await pressText(r, 'Go to Home');
    expect(resetToPartnerApp).toHaveBeenCalled();
  });

  it('Review sign out resets to Welcome', async () => {
    const r = await mount(ReviewScreen);
    await pressText(r, 'Log out');
    expect(resetToWelcome).toHaveBeenCalled();
  });
});

describe('partner tabs and job screens', () => {
  it('Home shows the greeting, today and live offers', async () => {
    const r = await mount(PartnerHomeScreen);
    const s = texts(r);
    expect(s).toContain('Ramesh');
    expect(s).toContain('Ceiling fan fitting, 2 fans');
    expect(s).toContain('₹1,298');
  });

  it('Home online toggle clears offers locally', async () => {
    const r = await mount(PartnerHomeScreen);
    await ReactTestRenderer.act(async () => {
      r.root
        .findByProps({ testID: 'online-toggle' })
        .props.onValueChange(false);
    });
    expect(r.root.findAllByProps({ testID: 'offer-offer-1' }).length).toBe(0);
    expect(texts(r)).toContain('You are offline');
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
