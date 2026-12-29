import React from 'react';
import { TextInput } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import i18n from '@/shared/i18n';
import App from '../src/app/App';
import { navigationRef } from '@/navigation/navigationRef';
import { getAuthState } from '@/features/auth/session';
import { CameraDeniedError } from '@/services/selfie';
import type { PartnerProfile } from '@/types';
import {
  callsTo,
  clearDevice,
  fail,
  mockApi,
  ok,
  partner,
  profile,
  seedSession,
  session,
  storedSession,
} from '../test-utils/mockApi';

const mockCapture = jest.fn();
jest.mock('@/services/selfie', () => ({
  CameraDeniedError: class extends Error {},
  captureSelfie: () => mockCapture(),
  openAppSettings: jest.fn(),
}));

type R = ReactTestRenderer.ReactTestRenderer;
const current = () => navigationRef.getCurrentRoute()?.name;
const root = () => navigationRef.getRootState()?.routes.map(r => r.name);
const find = (r: R, testID: string) => r.root.findAllByProps({ testID })[0];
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
const press = (r: R, testID: string) =>
  act(async () => find(r, testID).props.onPress());
/** The last pressable (the newest screen) holding this text. */
const pressText = (r: R, label: string) =>
  act(async () => {
    const all = r.root.findAll(
      n =>
        typeof n.props.onPress === 'function' &&
        n.findAll(c => c.children.includes(label)).length > 0,
    );
    all[all.length - 1].props.onPress();
  });
const type = (r: R, placeholder: string, value: string) =>
  act(async () => {
    r.root
      .findAllByType(TextInput)
      .filter(n => n.props.placeholder === placeholder)[0]
      .props.onChangeText(value);
  });

const me = profile({ id: 'partner-9', role: 'partner' });
const signedIn = (application: PartnerProfile) => ({
  session: session(1),
  user: { id: 'partner-9', phone: '+919876543210' },
  profile: me,
  partner: application,
});

/** An API that remembers the application; `overrides` replace single routes. */
function api(
  start: PartnerProfile = partner(),
  overrides: Parameters<typeof mockApi>[0] = {},
) {
  const s = { app: start };
  const change = (patch: Partial<PartnerProfile>) => {
    s.app = { ...s.app, ...patch };
    return ok(s.app);
  };
  const fetchMock = mockApi({
    'POST /auth/otp': () => ok({ resend_after_s: 30 }),
    'POST /auth/otp/verify': () =>
      ok({
        ...signedIn(s.app),
        is_new_user: true,
        next_step: 'partner_onboarding',
      }),
    'GET /auth/me': () =>
      ok({
        id: me.id,
        phone: me.phone,
        email: null,
        profile: me,
        partner: s.app,
      }),
    'GET /partner/me': () => ok(s.app),
    'PUT /partner/onboarding/trade': ({ body }) => change(body),
    'POST /partner/kyc/aadhaar/start': () =>
      ok({
        redirect_url: 'https://digilocker.stub.hearthly.local/authorize',
        state: 'st-1',
      }),
    'POST /partner/kyc/aadhaar/complete': () =>
      change({
        aadhaar_status: 'passed',
        kyc_name: 'Test Worker',
        aadhaar_masked: 'XXXX XXXX 4821',
      }),
    'POST /partner/kyc/selfie/photo': () => ({
      status: 201,
      body: { data: { path: 'partner-9/selfie-1.jpg' } },
    }),
    'POST /partner/kyc/selfie': () => change({ selfie_status: 'passed' }),
    'POST /partner/kyc/police-consent': () =>
      change({
        police_consent_at: '2026-11-17T10:00:00.000Z',
        police_status: 'pending',
      }),
    'PUT /partner/upi': ({ body }) =>
      change({
        upi_id: body.upi_id,
        upi_name: 'Test Worker',
        upi_status: 'passed',
      }),
    'POST /partner/onboarding/submit': () => change({ status: 'under_review' }),
    ...overrides,
  });
  return { fetchMock, change };
}

const READY: Partial<PartnerProfile> = {
  trade: 'cook',
  experience_years: 7,
  work_area: 'Noida',
  kyc_name: 'Test Worker',
  aadhaar_masked: 'XXXX XXXX 4821',
  aadhaar_status: 'passed',
  selfie_status: 'passed',
  police_consent_at: '2026-11-17T10:00:00.000Z',
  police_status: 'pending',
};

async function openPartnerPhone(r: R) {
  await pressText(r, i18n.t('welcome.cta'));
  await pressText(r, i18n.t('phone.partnerLink'));
  await pressText(r, i18n.t('common.continue', { lng: 'hi' }));
  expect(current()).toBe('PartnerPhoneOtp');
  await act(async () => {
    await i18n.changeLanguage('en');
  });
}
async function typePhone(r: R, digits = '9876543210') {
  const field = r.root.findAll(
    n => n.props.partner && n.props.label === i18n.t('partner.phone.label'),
  )[0];
  await act(async () => field.props.onChange(digits));
}
async function enterCode(r: R, code: string) {
  const otp = r.root.findAll(n => typeof n.props.onComplete === 'function')[0];
  await act(async () => otp.props.onChange(code));
  await act(async () => otp.props.onComplete(code));
}
/** The app opened by a worker who signed in earlier. */
async function openAs(
  application: PartnerProfile,
  overrides: Parameters<typeof mockApi>[0] = {},
) {
  await seedSession(signedIn(application));
  const a = api(application, overrides);
  return { ...a, r: await mount() };
}

beforeEach(async () => {
  await clearDevice();
  mockCapture.mockReset().mockResolvedValue('file:///selfie.jpg');
});
afterEach(async () => {
  await act(async () => mounted?.unmount());
  mounted = null;
  await i18n.changeLanguage('en');
});

describe('partner sign-up (PAR-ONB, PAR-KYC)', () => {
  it('goes from the phone number to under review, then Home once approved', async () => {
    const { fetchMock, change } = api();
    const r = await mount();
    await openPartnerPhone(r);
    await typePhone(r);
    await type(r, i18n.t('partner.phone.referralPlaceholder'), '98111 22334');
    await press(r, 'partner-phone-submit');
    expect(callsTo(fetchMock, 'POST', '/auth/otp')[0].body).toMatchObject({
      phone: '+919876543210',
      role: 'partner',
      referral_code: '9811122334',
    });
    await enterCode(r, '123456');
    expect(root()).toEqual(['PartnerOnboarding']);
    expect(storedSession().partner.status).toBe('draft');

    await pressText(r, 'Cooking');
    await pressText(r, '3–5');
    await type(r, i18n.t('partner.trade.areaPlaceholder'), ' Noida ');
    await press(r, 'trade-next');
    expect(
      callsTo(fetchMock, 'PUT', '/partner/onboarding/trade')[0].body,
    ).toEqual({ trade: 'cook', experience_years: 3, work_area: 'Noida' });
    expect(current()).toBe('Identity');

    await press(r, 'aadhaar-start');
    expect(texts(r)).toContain('Waiting for DigiLocker…');
    await press(r, 'aadhaar-return');
    expect(
      callsTo(fetchMock, 'POST', '/partner/kyc/aadhaar/complete')[0].body.state,
    ).toBe('st-1');
    expect(texts(r)).toContain('XXXX XXXX 4821');
    await press(r, 'selfie-start');
    expect(texts(r)).toContain('Matched with your Aadhaar photo');
    const upload = fetchMock.mock.calls.find(([u]) =>
      String(u).endsWith('/selfie/photo'),
    )![1] as RequestInit;
    expect(upload.body).toBeInstanceOf(FormData);
    // fetch adds the multipart boundary itself.
    expect(upload.headers).not.toHaveProperty('Content-Type');
    await pressText(r, i18n.t('partner.identity.policeCheck'));
    await press(r, 'identity-next');
    expect(
      callsTo(fetchMock, 'POST', '/partner/kyc/police-consent')[0].body,
    ).toEqual({ consent: true });
    expect(current()).toBe('Upi');

    await type(r, 'name@bank', 'worker@okbank');
    await press(r, 'upi-check');
    expect(texts(r)).toContain('Name at bank: Test Worker');
    await press(r, 'upi-submit');
    expect(root()).toEqual(['PartnerReview']);
    expect(texts(r)).toContain('Application submitted');

    change({ status: 'approved', police_status: 'passed', helper_only: true });
    await pressText(r, 'Check status');
    expect(texts(r)).toContain('You are approved');
    await pressText(r, 'Go to Home');
    expect(root()).toEqual(['PartnerApp']);
  });

  it('shows wrong codes and customer numbers, and lets the number be changed', async () => {
    let refuse = true;
    api(partner(), {
      'POST /auth/otp': () =>
        refuse
          ? fail(403, 'FORBIDDEN', { reason: 'customer_account' })
          : ok({ resend_after_s: 30 }),
      'POST /auth/otp/verify': () =>
        fail(400, 'OTP_INVALID', { attempts_left: 4 }),
    });
    const r = await mount();
    await openPartnerPhone(r);
    await press(r, 'partner-phone-submit');
    expect(texts(r)).toContain(i18n.t('phone.invalid'));
    await typePhone(r);
    await press(r, 'partner-phone-submit');
    expect(texts(r)).toContain(i18n.t('phone.customerAccount'));
    refuse = false;
    await press(r, 'partner-phone-submit');
    await enterCode(r, '000000');
    expect(current()).toBe('PartnerPhoneOtp');
    expect(texts(r)).toContain(i18n.t('otp.invalid', { count: 4 }));
    await press(r, 'partner-phone-change');
    expect(find(r, 'partner-phone-submit')).toBeDefined();
    expect(getAuthState().status).toBe('signedOut');
  });

  it('locks after too many wrong codes', async () => {
    api(partner(), {
      'POST /auth/otp/verify': () =>
        fail(423, 'OTP_LOCKED', {
          locked_until: new Date(Date.now() + 900_000).toISOString(),
        }),
    });
    const r = await mount();
    await openPartnerPhone(r);
    await typePhone(r);
    await press(r, 'partner-phone-submit');
    await enterCode(r, '000000');
    expect(find(r, 'partner-otp-locked')).toBeDefined();
    expect(find(r, 'partner-otp-resend')).toBeUndefined();
  });
});

describe('identity problems (PAR-KYC-01/02)', () => {
  const toIdentity = async (r: R) => {
    await press(r, 'trade-next');
    expect(current()).toBe('Identity');
  };
  const TRADE = {
    trade: 'cook',
    experience_years: 7,
    work_area: 'Noida',
  } as const;

  it('DigiLocker can fail and be tried again', async () => {
    let fails = true;
    const { r, fetchMock } = await openAs(partner(TRADE), {
      'POST /partner/kyc/aadhaar/complete': () =>
        fails
          ? fail(400, 'KYC_FAILED')
          : ok(partner({ ...TRADE, aadhaar_status: 'passed' })),
    });
    await toIdentity(r);
    // The exact number of years is kept when the range did not change.
    expect(
      callsTo(fetchMock, 'PUT', '/partner/onboarding/trade')[0].body
        .experience_years,
    ).toBe(7);
    await press(r, 'aadhaar-start');
    await press(r, 'aadhaar-return');
    expect(texts(r)).toContain(i18n.t('partner.identity.aadhaarFailed'));
    fails = false;
    await press(r, 'aadhaar-start');
    await press(r, 'aadhaar-return');
    expect(find(r, 'aadhaar-error')).toBeUndefined();
  });

  it('selfie: cancelled, camera denied, failed upload, no match, then a match', async () => {
    const base = partner({ ...TRADE, aadhaar_status: 'passed' });
    let upload = false;
    let match = false;
    const { r } = await openAs(base, {
      'POST /partner/kyc/selfie/photo': () =>
        upload ? ok({ path: 'p' }) : fail(500, 'INTERNAL_SERVER_ERROR'),
      'POST /partner/kyc/selfie': () =>
        ok({ ...base, selfie_status: match ? 'passed' : 'failed' }),
    });
    await toIdentity(r);
    mockCapture.mockResolvedValueOnce(null);
    await press(r, 'selfie-start');
    expect(find(r, 'selfie-error')).toBeUndefined();
    mockCapture.mockRejectedValueOnce(new CameraDeniedError());
    await press(r, 'selfie-start');
    expect(find(r, 'selfie-denied')).toBeDefined();
    await press(r, 'selfie-retry');
    expect(texts(r)).toContain(i18n.t('partner.identity.selfieError'));
    upload = true;
    await press(r, 'selfie-start');
    expect(find(r, 'selfie-mismatch')).toBeDefined();
    match = true;
    await press(r, 'selfie-retake');
    expect(texts(r)).toContain('Matched with your Aadhaar photo');
  });
});

describe('UPI and sending (PAR-KYC-04)', () => {
  const toUpi = async (r: R) => {
    await press(r, 'trade-next');
    await press(r, 'identity-next');
    expect(current()).toBe('Upi');
  };

  it('a name mismatch keeps the ID; the format is checked on the phone', async () => {
    const { r, fetchMock } = await openAs(partner(READY), {
      'PUT /partner/upi': () =>
        fail(409, 'UPI_NAME_MISMATCH', { upi_name: 'Someone Else' }),
    });
    await toUpi(r);
    // Consent was recorded before: not asked again.
    expect(
      callsTo(fetchMock, 'POST', '/partner/kyc/police-consent'),
    ).toHaveLength(0);
    await type(r, 'name@bank', 'worker');
    await press(r, 'upi-check');
    expect(texts(r)).toContain(i18n.t('partner.upi.invalid'));
    expect(callsTo(fetchMock, 'PUT', '/partner/upi')).toHaveLength(0);
    await type(r, 'name@bank', 'mismatch@okbank');
    await press(r, 'upi-check');
    expect(texts(r)).toContain('Someone Else');
    const input = r.root
      .findAllByType(TextInput)
      .filter(n => n.props.placeholder === 'name@bank')[0];
    expect(input.props.value).toBe('mismatch@okbank');
    expect(find(r, 'upi-submit')).toBeUndefined();
  });

  it('says which steps are missing; an application already sent opens Review', async () => {
    const app = partner({ ...READY, upi_id: 'a@okbank', upi_status: 'passed' });
    let sent = false;
    const { r } = await openAs(app, {
      'POST /partner/onboarding/submit': () =>
        sent
          ? fail(409, 'PARTNER_NOT_EDITABLE')
          : fail(400, 'ONBOARDING_INCOMPLETE', { missing: ['selfie'] }),
      'GET /partner/me': () => ok({ ...app, status: 'under_review' }),
    });
    await toUpi(r);
    await press(r, 'upi-submit');
    expect(texts(r)).toContain('Some steps are not complete: photo.');
    sent = true;
    await press(r, 'upi-submit');
    expect(root()).toEqual(['PartnerReview']);
  });
});

describe('opening the app as a partner', () => {
  it.each([
    ['draft', 'PartnerOnboarding'],
    ['under_review', 'PartnerReview'],
    ['approved', 'PartnerApp'],
  ] as const)('%s opens %s', async (status, route) => {
    await openAs(partner({ ...READY, status }));
    expect(root()).toEqual([route]);
  });

  it('not approved: shows the reason from staff and can be fixed', async () => {
    const { r } = await openAs(
      partner({
        ...READY,
        status: 'not_approved',
        review_reason: 'Photo is blurred.',
      }),
    );
    expect(texts(r)).toContain('Photo is blurred.');
    await press(r, 'review-fix');
    expect(root()).toEqual(['PartnerOnboarding']);
    expect(find(r, 'trade-next').props.disabled).toBe(false);
  });

  it('logging out of Review ends the session', async () => {
    const { r, fetchMock } = await openAs(
      partner({ ...READY, status: 'under_review' }),
    );
    await pressText(r, i18n.t('common.signOut'));
    expect(root()).toEqual(['Auth']);
    expect(storedSession()).toBeNull();
    expect(callsTo(fetchMock, 'POST', '/auth/sign-out')).toHaveLength(1);
  });
});
