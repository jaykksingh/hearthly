import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import '@/shared/i18n';
import { demoFlags, resetDemoFlags, setDemoFlag } from '@/config/demo';
import CustomerStack from '../src/navigation/CustomerStack';
import { getCategory } from '../src/features/customer/data';
import {
  byTimeDraft,
  draftFromParams,
  fixedDraft,
} from '../src/features/customer/booking/logic';
import {
  formToAddress,
  addressToForm,
  upsertAddress,
} from '../src/features/customer/addressForm';
import { ADDRESSES } from '../src/features/customer/data';
import JobSummaryScreen from '../src/features/customer/booking/JobSummaryScreen';
import ReviewScreen from '../src/features/customer/booking/ReviewScreen';
import { NoWorkerScreen } from '../src/features/customer/booking/SearchingScreen';
import { DemoSheet } from '../src/features/common/DemoSwitcher';

const mockJump = jest.fn();
const mockReset = jest.fn();
jest.mock('@/navigation/flow', () => ({
  jump: (...a: unknown[]) => mockJump(...a),
  resetToCustomerApp: () => mockReset('customer'),
  resetToPartnerApp: () => mockReset('partner'),
  resetToWelcome: jest.fn(),
}));
jest.mock('@/features/common/LogoutButton', () => () => null);

type R = ReactTestRenderer.ReactTestRenderer;
const mounted: R[] = [];
afterEach(async () => {
  resetDemoFlags();
  mockJump.mockClear();
  mockReset.mockClear();
  await ReactTestRenderer.act(async () => {
    mounted.splice(0).forEach(r => r.unmount());
  });
});

const texts = (r: R) =>
  r.root
    .findAll(n => (n.type as unknown) === 'Text')
    .map(n => n.children.join(''))
    .join(' | ');

const Stack = createNativeStackNavigator<any>();
const mountScreen = async (
  component: React.ComponentType<any>,
  params?: object,
) => {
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

const elec = getCategory('electrician')!;
const fan = elec.services!.find(s => s.slug === 'fan-install')!;

describe('booking draft in route params', () => {
  it('builds the draft from the rate card picks', () => {
    const d = fixedDraft(elec, { [fan.id]: 3 });
    expect(d.mode).toBe('fixed');
    expect(d.items).toHaveLength(1);
    expect(d.items[0]).toMatchObject({ service_id: fan.id, qty: 3 });
    expect(draftFromParams({ draft: d })).toBe(d);
    expect(draftFromParams(undefined).items.length).toBeGreaterThan(0);
  });

  it('builds a by-time draft', () => {
    const hourly = elec.services!.find(s => s.mode === 'by_time')!;
    const d = byTimeDraft(elec, hourly, 3);
    expect(d.mode).toBe('by_time');
    expect(d.hours).toBe(3);
  });

  it('Job summary shows the picks it was given, not the sample', async () => {
    const r = await mountScreen(JobSummaryScreen, {
      draft: fixedDraft(elec, { [fan.id]: 4 }),
    });
    const s = texts(r);
    expect(s).toContain(fan.name.en);
    expect(
      r.root.findByProps({ testID: `summary-stepper-${fan.id}` }),
    ).toBeTruthy();
  });

  it('Review shows the chosen address and time from params', async () => {
    const parents = ADDRESSES[1];
    const draft = {
      ...fixedDraft(elec, { [fan.id]: 1 }),
      material: 'customer_provides' as const,
      schedule: { type: 'asap' as const },
    };
    const r = await mountScreen(ReviewScreen, { draft, address: parents });
    const s = texts(r);
    expect(s).toContain('As soon as possible');
    expect(s).toContain(parents.street ?? parents.house_no ?? '');
  });

  it('NoWorker retry replaces with Searching for the same booking', async () => {
    const draft = fixedDraft(elec, { [fan.id]: 1 });
    let nav: any;
    let r!: R;
    const Probe = (p: any) => {
      nav = p.navigation;
      return <NoWorkerScreen {...p} />;
    };
    const replace = jest.fn();
    await ReactTestRenderer.act(async () => {
      r = ReactTestRenderer.create(
        <NavigationContainer>
          <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen
              name="Screen"
              component={Probe}
              initialParams={{ id: 'bk-new', draft, attempt: 1 }}
            />
          </Stack.Navigator>
        </NavigationContainer>,
      );
    });
    mounted.push(r);
    nav.replace = replace;
    await ReactTestRenderer.act(async () => {
      r.root.findByProps({ testID: 'no-worker-retry' }).props.onPress();
    });
    expect(replace).toHaveBeenCalledWith('Searching', {
      id: 'bk-new',
      draft,
      address: undefined,
      attempt: 2,
    });
  });
});

describe('saved address edits', () => {
  it('turns a form into a saved address and keeps the id on edit', () => {
    const home = ADDRESSES[0];
    const form = { ...addressToForm(home), label: 'Flat' };
    const saved = formToAddress(form, home);
    expect(saved.id).toBe(home.id);
    expect(saved.label).toBe('Flat');
    expect(saved.is_default).toBe(home.is_default);
  });

  it('upserts: replaces by id, adds new ones at the end', () => {
    const edited = { ...ADDRESSES[1], label: 'Parents' };
    const after = upsertAddress(ADDRESSES, edited);
    expect(after).toHaveLength(ADDRESSES.length);
    expect(after.find(a => a.id === edited.id)?.label).toBe('Parents');
    const added = formToAddress(addressToForm(ADDRESSES[0]));
    const more = upsertAddress(ADDRESSES, added);
    expect(more).toHaveLength(ADDRESSES.length + 1);
    expect(more[more.length - 1].is_default).toBe(false);
  });
});

describe('Demo switcher', () => {
  const press = async (r: R, testID: string) => {
    await ReactTestRenderer.act(async () => {
      r.root.findByProps({ testID }).props.onPress();
    });
  };
  const mountSheet = async (role: 'customer' | 'partner') => {
    let r!: R;
    const onClose = jest.fn();
    await ReactTestRenderer.act(async () => {
      r = ReactTestRenderer.create(
        <DemoSheet visible onClose={onClose} role={role} />,
      );
    });
    mounted.push(r);
    return { r, onClose };
  };

  it('toggles offline and remounts the app', async () => {
    const { r, onClose } = await mountSheet('customer');
    await ReactTestRenderer.act(async () => {
      r.root.findByProps({ testID: 'demo-offline' }).props.onValueChange(true);
    });
    expect(demoFlags.offline).toBe(true);
    expect(onClose).toHaveBeenCalled();
    expect(mockReset).toHaveBeenCalledWith('customer');
  });

  it('jumps to a payment failure for customers', async () => {
    const { r } = await mountSheet('customer');
    await press(r, 'demo-payment');
    expect(demoFlags.paymentFails).toBe(true);
    expect(mockJump).toHaveBeenCalledWith(
      'CustomerApp',
      expect.objectContaining({ screen: 'JobPay' }),
    );
  });

  it('offers the partner-only states to partners only', async () => {
    const partner = await mountSheet('partner');
    expect(
      partner.r.root.findAllByProps({ testID: 'demo-notApproved' }).length,
    ).toBeGreaterThan(0);
    await press(partner.r, 'demo-camera');
    expect(demoFlags.cameraDenied).toBe(true);
    await press(partner.r, 'demo-expired');
    expect(demoFlags.expiredDocument).toBe(true);
    const customer = await mountSheet('customer');
    expect(
      customer.r.root.findAllByProps({ testID: 'demo-notApproved' }),
    ).toHaveLength(0);
  });

  it('resets every flag', async () => {
    setDemoFlag('emptyInbox', true);
    const { r } = await mountSheet('customer');
    await press(r, 'demo-reset');
    expect(demoFlags.emptyInbox).toBe(false);
  });
});

// Keeps the real navigator in the import graph so a broken param type or
// screen registration fails the suite.
it('registers the customer stack', () => {
  expect(CustomerStack).toBeDefined();
});

describe('Hindi proper nouns', () => {
  const { localizeProper } = require('../src/shared/format');
  it('shows names and places in Devanagari on Hindi screens only', () => {
    expect(localizeProper('Ramesh Kumar', 'hi')).toBe('रमेश कुमार');
    expect(
      localizeProper('Gaur City 2, Tower 7, Greater Noida West', 'hi'),
    ).toBe('गौर सिटी 2, टावर 7, ग्रेटर नोएडा वेस्ट');
    expect(localizeProper('Ramesh Kumar', 'en')).toBe('Ramesh Kumar');
  });
});
