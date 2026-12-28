import React from 'react';
import { TextInput } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import i18n from '@/shared/i18n';
import App from '../src/app/App';
import AddressFields from '../src/features/customer/AddressFields';
import { navigationRef } from '@/navigation/navigationRef';
import { getAuthState } from '@/features/auth/session';
import {
  callsTo,
  clearDevice,
  fail,
  mockApi,
  ok,
  profile,
  seedSession,
  session,
  storedSession,
} from '../test-utils/mockApi';

type R = ReactTestRenderer.ReactTestRenderer;
const current = () => navigationRef.getCurrentRoute()?.name;
const rootRoute = () => navigationRef.getRootState()?.routes[0]?.name;
const byTestId = (r: R, id: string) => r.root.findAllByProps({ testID: id })[0];
const texts = (r: R) =>
  r.root
    .findAll(n => (n.type as unknown) === 'Text')
    .map(n => n.children.join(''))
    .join(' | ');

let mounted: R | null = null;

async function mount(): Promise<R> {
  let r!: R;
  await act(async () => {
    r = ReactTestRenderer.create(<App />);
  });
  await act(async () => {});
  mounted = r;
  return r;
}

const press = async (node: ReactTestRenderer.ReactTestInstance) =>
  act(async () => node.props.onPress());

async function openPhone(r: R) {
  await press(
    r.root.findAll(
      n =>
        typeof n.props.onPress === 'function' &&
        n.findAll(c => c.children.includes(i18n.t('welcome.cta'))).length > 0,
    )[0],
  );
  expect(current()).toBe('Phone');
}

async function typePhone(r: R, digits: string) {
  const input = r.root.findAllByType(TextInput)[0];
  await act(async () => input.props.onChangeText(digits));
}

async function enterCode(r: R, code: string) {
  const otp = r.root.findAll(n => typeof n.props.onComplete === 'function')[0];
  await act(async () => otp.props.onChange(code));
  await act(async () => otp.props.onComplete(code));
}

const verified = (over: Record<string, unknown> = {}) => ({
  session: session(1),
  user: { id: 'cust-1', phone: '+919876543210' },
  profile: profile(),
  is_new_user: true,
  next_step: 'customer_onboarding',
  ...over,
});

beforeEach(async () => {
  await clearDevice();
});

afterEach(async () => {
  await act(async () => mounted?.unmount());
  mounted = null;
  await i18n.changeLanguage('en');
});

describe('customer sign-up: phone, OTP, name, address (CUS-AUTH-02..05)', () => {
  it('a new number: sends the code, verifies it, and saves name + address in one call', async () => {
    let saved: unknown;
    const fetchMock = mockApi({
      'POST /auth/otp': () => ok({ resend_after_s: 30 }),
      'POST /auth/otp/verify': () => ok(verified()),
      'POST /onboarding/customer': ({ body }) => {
        saved = body;
        return {
          status: 201,
          body: {
            data: {
              profile: profile({ full_name: 'Anita Sharma' }),
              address: { id: 'addr-1' },
            },
          },
        };
      },
    });
    const r = await mount();
    await openPhone(r);
    await typePhone(r, '98765 43210');
    await press(byTestId(r, 'phone-submit'));
    expect(current()).toBe('Otp');
    expect(callsTo(fetchMock, 'POST', '/auth/otp')[0].body).toEqual({
      phone: '+919876543210',
      whatsapp_opt_in: true,
      preferred_language: 'en',
    });

    await enterCode(r, '123456');
    expect(callsTo(fetchMock, 'POST', '/auth/otp/verify')[0].body).toEqual({
      phone: '+919876543210',
      code: '123456',
    });
    expect(current()).toBe('Name');
    expect(rootRoute()).toBe('CustomerOnboarding'); // Back never returns to the OTP
    expect(getAuthState().status).toBe('signedIn');

    // Name (email optional) and a referral code.
    const field = (label: string) =>
      r.root.findAll(n => n.props.label === label && n.props.onChangeText)[0];
    await act(async () =>
      field(i18n.t('customer.profile.nameLabel')).props.onChangeText(
        'Anita Sharma',
      ),
    );
    await press(byTestId(r, 'referral-add'));
    await act(async () =>
      field(i18n.t('customer.profile.referralLabel')).props.onChangeText(
        'friend-10',
      ),
    );
    await press(
      r.root.findAll(
        n =>
          typeof n.props.onPress === 'function' &&
          n.props.title === i18n.t('common.continue'),
      )[0],
    );
    expect(current()).toBe('Address');

    // Address: a flat with the gate app.
    const fields = r.root.findByType(AddressFields);
    await act(async () =>
      fields.props.setForm((f: object) => ({
        ...f,
        society: 'Ace City',
        tower: 'B',
        flatNo: '1203',
        area: 'Greater Noida West',
        city: 'Greater Noida',
        pincode: '201306',
      })),
    );
    await press(byTestId(r, 'address-save'));
    expect(saved).toEqual({
      full_name: 'Anita Sharma',
      email: null,
      referral_code: 'friend-10',
      address: {
        kind: 'flat',
        label: 'Home',
        society_name: 'Ace City',
        tower: 'B',
        flat_no: '1203',
        area: 'Greater Noida West',
        city: 'Greater Noida',
        pincode: '201306',
        gate_approval: 'gate_app',
      },
    });
    expect(
      callsTo(fetchMock, 'POST', '/onboarding/customer')[0].headers
        .Authorization,
    ).toBe('Bearer at-1');
    expect(current()).toBe('Home');
    expect(rootRoute()).toBe('CustomerApp');
    expect(storedSession().profile.full_name).toBe('Anita Sharma');
  });

  it('a returning customer sees only phone and OTP, then Home (CUS-AUTH-06)', async () => {
    mockApi({
      'POST /auth/otp': () => ok({ resend_after_s: 30 }),
      'POST /auth/otp/verify': () =>
        ok(
          verified({
            profile: profile({ full_name: 'Anita' }),
            is_new_user: false,
            next_step: 'home',
          }),
        ),
    });
    const r = await mount();
    await openPhone(r);
    await typePhone(r, '9876543210');
    await press(byTestId(r, 'phone-submit'));
    await enterCode(r, '123456');
    expect(current()).toBe('Home');
    expect(rootRoute()).toBe('CustomerApp');
  });

  it('an invalid number is an inline error and nothing is sent', async () => {
    const fetchMock = mockApi({});
    const r = await mount();
    await openPhone(r);
    await typePhone(r, '12345');
    await press(byTestId(r, 'phone-submit'));
    expect(texts(r)).toContain(i18n.t('phone.invalid'));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shows why a code could not be sent (offline, partner number)', async () => {
    mockApi({
      'POST /auth/otp': () =>
        fail(403, 'FORBIDDEN', { reason: 'partner_account' }),
    });
    const r = await mount();
    await openPhone(r);
    await typePhone(r, '9876543210');
    await press(byTestId(r, 'phone-submit'));
    expect(current()).toBe('Phone');
    expect(texts(r)).toContain(i18n.t('phone.partnerAccount'));

    (globalThis as { fetch: unknown }).fetch = jest.fn(async () => {
      throw new TypeError('offline');
    });
    await press(byTestId(r, 'phone-submit'));
    expect(texts(r)).toContain(i18n.t('errors.network'));
  });

  it('a code sent moments ago (back and forth) opens the OTP screen with the wait left', async () => {
    mockApi({
      'POST /auth/otp': () =>
        fail(429, 'OTP_RESEND_TOO_SOON', { retry_after_s: 12 }),
    });
    const r = await mount();
    await openPhone(r);
    await typePhone(r, '9876543210');
    await press(byTestId(r, 'phone-submit'));
    expect(current()).toBe('Otp');
    expect(texts(r)).toContain(i18n.t('otp.resendIn', { time: '0:12' }));
  });
});

describe('the OTP step (CUS-AUTH-03)', () => {
  async function atOtp(routes: Parameters<typeof mockApi>[0]) {
    const fetchMock = mockApi({
      'POST /auth/otp': () => ok({ resend_after_s: 30 }),
      ...routes,
    });
    const r = await mount();
    await openPhone(r);
    await typePhone(r, '9876543210');
    await press(byTestId(r, 'phone-submit'));
    expect(current()).toBe('Otp');
    return { r, fetchMock };
  }

  it('a wrong code says how many tries are left and clears the boxes', async () => {
    const { r } = await atOtp({
      'POST /auth/otp/verify': () =>
        fail(400, 'OTP_INVALID', { attempts_left: 3 }),
    });
    await enterCode(r, '000000');
    expect(current()).toBe('Otp');
    expect(texts(r)).toContain(i18n.t('otp.invalid', { count: 3 }));
    const otp = r.root.findAll(
      n => typeof n.props.onComplete === 'function',
    )[0];
    expect(otp.props.value).toBe('');
    expect(getAuthState().status).toBe('signedOut');
  });

  it('five wrong tries lock the number: a countdown, no resend, then a new code', async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
    jest.setSystemTime(new Date('2026-11-17T10:00:00.000Z'));
    try {
      const lockedUntil = '2026-11-17T10:15:00.000Z'; // 3:45 PM IST
      const { r, fetchMock } = await atOtp({
        'POST /auth/otp/verify': () =>
          fail(423, 'OTP_LOCKED', { locked_until: lockedUntil }),
      });
      await enterCode(r, '000000');
      expect(byTestId(r, 'otp-locked')).toBeDefined();
      expect(texts(r)).toContain(i18n.t('otp.lockedTitle'));
      expect(texts(r)).toContain(
        i18n.t('otp.lockedFor', { countdown: '15:00', time: '3:45 PM' }),
      );
      expect(byTestId(r, 'otp-verify').props.disabled).toBe(true);
      // No way to ask for a code that the API would refuse anyway.
      expect(byTestId(r, 'otp-resend')).toBeUndefined();
      expect(texts(r)).not.toContain(i18n.t('otp.resendIn', { time: '0:30' }));

      // The countdown runs.
      await act(async () => {
        jest.advanceTimersByTime(60_000);
      });
      expect(texts(r)).toContain(
        i18n.t('otp.lockedFor', { countdown: '14:00', time: '3:45 PM' }),
      );

      // At the end: a new code can be asked for.
      await act(async () => {
        jest.advanceTimersByTime(14 * 60_000 + 1_000);
      });
      expect(byTestId(r, 'otp-locked')).toBeUndefined();
      expect(byTestId(r, 'otp-unlocked')).toBeDefined();
      await press(byTestId(r, 'otp-resend'));
      expect(callsTo(fetchMock, 'POST', '/auth/otp')).toHaveLength(2);
      expect(byTestId(r, 'otp-unlocked')).toBeUndefined();
    } finally {
      jest.useRealTimers();
    }
  });

  it('a lock from resend shows the same countdown', async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
    jest.setSystemTime(new Date('2026-11-17T10:00:00.000Z'));
    try {
      const { r } = await atOtp(
        {
          'POST /auth/otp/verify': () => fail(400, 'OTP_EXPIRED'),
        },
      );
      await enterCode(r, '123456');
      await act(async () => {
        jest.advanceTimersByTime(31_000);
      });
      mockApi({
        'POST /auth/otp': () =>
          fail(423, 'OTP_LOCKED', { locked_until: '2026-11-17T10:10:31.000Z' }),
      });
      await press(byTestId(r, 'otp-resend'));
      expect(byTestId(r, 'otp-locked')).toBeDefined();
      expect(texts(r)).toContain(
        i18n.t('otp.lockedFor', { countdown: '10:00', time: '3:40 PM' }),
      );
      expect(byTestId(r, 'otp-resend')).toBeUndefined();
    } finally {
      jest.useRealTimers();
    }
  });

  it('an expired code asks for a new one; resend is available after 30 s', async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
    try {
      const { r, fetchMock } = await atOtp({
        'POST /auth/otp/verify': () => fail(400, 'OTP_EXPIRED'),
      });
      await enterCode(r, '123456');
      expect(texts(r)).toContain(i18n.t('otp.expired'));
      expect(byTestId(r, 'otp-resend')).toBeUndefined();
      await act(async () => {
        jest.advanceTimersByTime(31_000);
      });
      await press(byTestId(r, 'otp-resend'));
      expect(callsTo(fetchMock, 'POST', '/auth/otp')).toHaveLength(2);
      expect(texts(r)).toContain(i18n.t('otp.resendIn', { time: '0:30' }));
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('opening the app (CUS-AUTH-01/07)', () => {
  it('a saved session goes straight to Home, and the profile is refreshed', async () => {
    await seedSession({
        session: session(1),
        user: { id: 'cust-1', phone: '+919876543210' },
        profile: profile({ full_name: 'Anita' }),
      });
    const fetchMock = mockApi({
      'GET /auth/me': () =>
        ok({ id: 'cust-1', profile: profile({ full_name: 'Anita Sharma' }) }),
    });
    await mount();
    expect(current()).toBe('Home');
    expect(callsTo(fetchMock, 'GET', '/auth/me')).toHaveLength(1);
    expect(getAuthState()).toMatchObject({
      profile: { full_name: 'Anita Sharma' },
    });
  });

  it('signed in without a name yet: onboarding', async () => {
    await seedSession({
        session: session(1),
        user: { id: 'cust-1', phone: '+919876543210' },
        profile: profile(),
      });
    mockApi({ 'GET /auth/me': () => ok({ profile: profile() }) });
    await mount();
    expect(current()).toBe('Name');
  });

  it('a session the API no longer accepts goes back to Welcome', async () => {
    await seedSession({
        session: session(1),
        user: { id: 'cust-1', phone: '+919876543210' },
        profile: profile({ full_name: 'Anita' }),
      });
    mockApi({
      'GET /auth/me': () => fail(401, 'UNAUTHORIZED'),
      'POST /auth/refresh': () => fail(401, 'UNAUTHORIZED'),
    });
    const r = await mount();
    await act(async () => {});
    expect(current()).toBe('Welcome');
    expect(storedSession()).toBeNull();
    // Not a silent sign-out: Welcome says what happened.
    expect(byTestId(r, 'signed-out-notice')).toBeDefined();
    expect(texts(r)).toContain(i18n.t('welcome.signedOut.expired'));
    await press(byTestId(r, 'signed-out-ok'));
    expect(byTestId(r, 'signed-out-notice')).toBeUndefined();
  });

  it('the notice goes away once the person starts signing in again', async () => {
    await seedSession({
      session: session(1),
      user: { id: 'cust-1', phone: '+919876543210' },
      profile: profile({ full_name: 'Anita' }),
    });
    mockApi({
      'GET /auth/me': () =>
        fail(401, 'UNAUTHORIZED', {
          reason: 'session_revoked',
          revoked_because: 'signed_out',
        }),
    });
    const r = await mount();
    await act(async () => {});
    expect(texts(r)).toContain(
      i18n.t('welcome.signedOut.signed_out_elsewhere'),
    );
    await openPhone(r);
    await act(async () => navigationRef.goBack());
    expect(byTestId(r, 'signed-out-notice')).toBeUndefined();
  });

  it('offline at startup: the saved session and profile are used', async () => {
    await seedSession({
        session: session(1),
        user: { id: 'cust-1', phone: '+919876543210' },
        profile: profile({ full_name: 'Anita' }),
      });
    (globalThis as { fetch: unknown }).fetch = jest.fn(async () => {
      throw new TypeError('offline');
    });
    await mount();
    await act(async () => {});
    expect(current()).toBe('Home');
    expect(getAuthState().status).toBe('signedIn');
  });
});

describe('log out (CUS-AUTH-07)', () => {
  const saved = () =>
    seedSession({
        session: session(1),
        user: { id: 'cust-1', phone: '+919876543210' },
        profile: profile({ full_name: 'Anita' }),
      });

  it('Account > Log out asks first, then clears the session and ends it on the API', async () => {
    await saved();
    const fetchMock = mockApi({
      'GET /auth/me': () => ok({ profile: profile({ full_name: 'Anita' }) }),
      'POST /auth/sign-out': () => ({ status: 204 }),
    });
    const r = await mount();
    await act(async () =>
      navigationRef.navigate('CustomerApp', {
        screen: 'Tabs',
        params: { screen: 'Account' },
      } as never),
    );
    expect(current()).toBe('Account');
    const logout = r.root.findAll(
      n =>
        typeof n.props.onPress === 'function' &&
        n.props.title === i18n.t('common.signOut'),
    )[0];
    await press(logout);
    // Nothing happens before the confirm.
    expect(getAuthState().status).toBe('signedIn');
    const confirm = r.root.findAll(
      n => typeof n.props.onConfirm === 'function' && n.props.visible === true,
    )[0];
    await act(async () => confirm.props.onConfirm());
    await act(async () => {});
    expect(current()).toBe('Welcome');
    expect(getAuthState().status).toBe('signedOut');
    expect(storedSession()).toBeNull();
    expect(callsTo(fetchMock, 'POST', '/auth/sign-out')).toHaveLength(1);
  });

  it('Back on the first onboarding step signs out', async () => {
    await seedSession({
        session: session(1),
        user: { id: 'cust-1', phone: '+919876543210' },
        profile: profile(),
      });
    const fetchMock = mockApi({
      'GET /auth/me': () => ok({ profile: profile() }),
      'POST /auth/sign-out': () => ({ status: 204 }),
    });
    const r = await mount();
    expect(current()).toBe('Name');
    const back = r.root.findAll(
      n =>
        typeof n.props.onBack === 'function' &&
        n.props.backLabel === i18n.t('common.signOut'),
    )[0];
    await act(async () => back.props.onBack());
    await act(async () => {});
    expect(current()).toBe('Welcome');
    expect(getAuthState().status).toBe('signedOut');
    expect(callsTo(fetchMock, 'POST', '/auth/sign-out')).toHaveLength(1);
  });
});

describe('saving the address (CUS-AUTH-05)', () => {
  async function atAddress(routes: Parameters<typeof mockApi>[0]) {
    await seedSession({
        session: session(1),
        user: { id: 'cust-1', phone: '+919876543210' },
        profile: profile(),
      });
    mockApi({ 'GET /auth/me': () => ok({ profile: profile() }), ...routes });
    const r = await mount();
    await act(async () =>
      navigationRef.navigate('CustomerOnboarding', {
        screen: 'Address',
        params: { fullName: 'Anita', email: '' },
      } as never),
    );
    expect(current()).toBe('Address');
    const fields = r.root.findByType(AddressFields);
    await act(async () =>
      fields.props.setForm((f: object) => ({
        ...f,
        society: 'Ace City',
        flatNo: '1203',
        area: 'Sector 1',
        city: 'Noida',
        pincode: '201301',
      })),
    );
    return r;
  }

  it('the API pointing at a field marks it, and nothing moves on', async () => {
    const r = await atAddress({
      'POST /onboarding/customer': () =>
        fail(400, 'VALIDATION_FAILED', { 'address.pincode': ['bad'] }),
    });
    await press(byTestId(r, 'address-save'));
    expect(current()).toBe('Address');
    expect(texts(r)).toContain(i18n.t('customer.address.checkDetails'));
  });

  it('offline: says so and keeps the form', async () => {
    const r = await atAddress({});
    (globalThis as { fetch: unknown }).fetch = jest.fn(async () => {
      throw new TypeError('offline');
    });
    await press(byTestId(r, 'address-save'));
    expect(current()).toBe('Address');
    expect(texts(r)).toContain(i18n.t('errors.network'));
  });
});
