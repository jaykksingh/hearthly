/**
 * @format
 */
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import i18n from '@/shared/i18n';
import App from '../src/app/App';
import { navigationRef } from '@/navigation/navigationRef';
import {
  resetToCustomerApp,
  resetToPartnerApp,
  resetToWelcome,
} from '@/navigation/flow';

const text = (r: ReactTestRenderer.ReactTestRenderer) =>
  JSON.stringify(r.toJSON());

const current = () => navigationRef.getCurrentRoute()?.name;

async function mount() {
  let r!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    r = ReactTestRenderer.create(<App />);
  });
  await ReactTestRenderer.act(async () => {});
  mounted = r;
  return r;
}

let mounted: ReactTestRenderer.ReactTestRenderer | null = null;

afterEach(async () => {
  await ReactTestRenderer.act(async () => mounted?.unmount());
  mounted = null;
  await i18n.changeLanguage('en');
});

test('opens on Welcome with no session', async () => {
  const r = await mount();
  expect(current()).toBe('Welcome');
  expect(text(r)).toContain(i18n.t('welcome.cta'));
});

test('reset helpers land on the right root screens', async () => {
  await mount();
  await ReactTestRenderer.act(async () => resetToCustomerApp());
  expect(current()).toBe('Home');
  await ReactTestRenderer.act(async () => resetToPartnerApp());
  expect(current()).toBe('Home');
  expect(navigationRef.getRootState()?.routes[0]?.name).toBe('PartnerApp');
  await ReactTestRenderer.act(async () => resetToWelcome());
  expect(current()).toBe('Welcome');
  expect(navigationRef.getRootState()?.routes).toHaveLength(1);
});
