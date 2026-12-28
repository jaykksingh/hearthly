import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import i18n from '@/shared/i18n';
import App from '../src/app/App';
import { navigationRef } from '@/navigation/navigationRef';
import {
  clearDevice,
  mockApi,
  ok,
  profile,
  session,
} from '../test-utils/mockApi';

const current = () => navigationRef.getCurrentRoute()?.name;

const byText = (r: ReactTestRenderer.ReactTestRenderer, label: string) =>
  r.root.findAll(
    n =>
      typeof n.props.onPress === 'function' &&
      n.findAll(c => c.children.includes(label)).length > 0,
  )[0];

const press = async (n: ReactTestRenderer.ReactTestInstance) =>
  ReactTestRenderer.act(async () => n.props.onPress());

let mounted: ReactTestRenderer.ReactTestRenderer | null = null;

afterEach(async () => {
  await ReactTestRenderer.act(async () => mounted?.unmount());
  mounted = null;
  await i18n.changeLanguage('en');
  // A signed-in test keeps its session on the (mock) phone: start clean.
  await clearDevice();
});

async function mount() {
  let r!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    r = ReactTestRenderer.create(<App />);
  });
  await ReactTestRenderer.act(async () => {});
  mounted = r;
  return r;
}

test('customer path: Welcome -> Phone -> Otp -> Name (new number)', async () => {
  mockApi({
    'POST /auth/otp/verify': () =>
      ok({
        session: session(1),
        user: { id: 'cust-1', phone: '+919876543210' },
        profile: profile(),
        is_new_user: true,
        next_step: 'customer_onboarding',
      }),
  });
  const r = await mount();
  await press(byText(r, i18n.t('welcome.cta')));
  expect(current()).toBe('Phone');

  await ReactTestRenderer.act(async () =>
    navigationRef.navigate('Auth', {
      screen: 'Otp',
      params: { digits: '9876543210', whatsappOptIn: true, resendAfterS: 30 },
    } as never),
  );
  expect(current()).toBe('Otp');

  // hearthly-api checks the code; a new number moves on to onboarding (Name).
  const otp = r.root.findAll(n => typeof n.props.onComplete === 'function')[0];
  await ReactTestRenderer.act(async () => otp.props.onComplete('123456'));
  expect(current()).toBe('Name');
});

test('partner path starts from the customer Phone screen', async () => {
  const r = await mount();
  await press(byText(r, i18n.t('welcome.cta')));
  await press(byText(r, i18n.t('phone.partnerLink')));
  expect(current()).toBe('PartnerLanguage');
  await press(byText(r, i18n.t('common.continue', { lng: 'hi' })));
  expect(current()).toBe('PartnerPhoneOtp');
});
