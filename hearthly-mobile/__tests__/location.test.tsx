/**
 * "Use my current location" (CUS-AUTH-05): the explainer before the system
 * prompt, the way to Settings after a refusal, and a read that always ends
 * (no endless "Fetching location" on iOS).
 */
import React, { useState } from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Linking, PermissionsAndroid, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Geolocation from '@react-native-community/geolocation';
import '@/shared/i18n';
import i18n from '@/shared/i18n';
import AddressFields from '../src/features/customer/AddressFields';
import {
  emptyAddress,
  type AddressForm,
} from '../src/features/customer/addressForm';
import {
  LocationDeniedError,
  LocationUnavailableError,
  getCurrentCoords,
  locationPermission,
  requestLocationPermission,
} from '@/services/location';

const { act } = ReactTestRenderer;
const geo = Geolocation as unknown as {
  requestAuthorization: jest.Mock;
  getCurrentPosition: jest.Mock;
};
const KEY = 'hearthly.location.permission';
const DENIED = { code: 1, message: 'User denied access to location services.' };
const UNAVAILABLE = { code: 2, message: 'Location services disabled.' };
const FINE = PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION;
const COARSE = PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION;
const {
  GRANTED,
  DENIED: ANDROID_DENIED,
  NEVER_ASK_AGAIN,
} = PermissionsAndroid.RESULTS;

const originalOS = Platform.OS;
const setOS = (os: 'ios' | 'android') => {
  (Platform as { OS: string }).OS = os;
};

/** The position answers with a fix. */
const answers = () =>
  geo.getCurrentPosition.mockImplementation(success =>
    success({ coords: { latitude: 28.6, longitude: 77.4 } }),
  );
/** The position answers with an error. */
const fails = (err: { code: number; message: string }) =>
  geo.getCurrentPosition.mockImplementation((_s, error) => error(err));

let check: jest.SpyInstance;
let requestMultiple: jest.SpyInstance;
let openSettings: jest.SpyInstance;

beforeEach(async () => {
  await AsyncStorage.clear();
  geo.requestAuthorization.mockClear();
  geo.getCurrentPosition.mockReset();
  answers();
  check = jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(false);
  requestMultiple = jest
    .spyOn(PermissionsAndroid, 'requestMultiple')
    .mockResolvedValue({ [FINE]: GRANTED, [COARSE]: GRANTED } as never);
  openSettings = jest
    .spyOn(Linking, 'openSettings')
    .mockResolvedValue(undefined as never);
  // A spy made again on the same method is the same spy: start its count anew.
  [check, requestMultiple, openSettings].forEach(m => m.mockClear());
});

afterEach(() => {
  setOS(originalOS as 'ios');
  jest.restoreAllMocks();
});

describe('location service', () => {
  it('never calls requestAuthorization (it never answers on iOS after a "no")', async () => {
    setOS('ios');
    fails(DENIED);
    await expect(getCurrentCoords()).rejects.toBeInstanceOf(
      LocationDeniedError,
    );
    expect(geo.requestAuthorization).not.toHaveBeenCalled();
    // iOS will not ask again: remembered as blocked.
    expect(await AsyncStorage.getItem(KEY)).toBe('blocked');
    expect(await locationPermission()).toBe('blocked');
  });

  it('a fix resolves with coordinates and is remembered as granted', async () => {
    setOS('ios');
    await expect(getCurrentCoords()).resolves.toEqual({ lat: 28.6, lng: 77.4 });
    expect(await locationPermission()).toBe('granted');
  });

  it('location services off is "unavailable", not "denied"', async () => {
    fails(UNAVAILABLE);
    await expect(getCurrentCoords()).rejects.toBeInstanceOf(
      LocationUnavailableError,
    );
    expect(await AsyncStorage.getItem(KEY)).toBeNull();
  });

  it('asks with a time limit, and gives up on its own if the native side is silent', async () => {
    jest.useFakeTimers();
    try {
      geo.getCurrentPosition.mockImplementation(() => {});
      const read = getCurrentCoords();
      const options = geo.getCurrentPosition.mock.calls[0][2];
      expect(options.timeout).toBe(30_000);
      jest.advanceTimersByTime(32_000);
      await expect(read).rejects.toBeInstanceOf(LocationUnavailableError);
    } finally {
      jest.useRealTimers();
    }
  });

  it('iOS starts "askable" and needs no separate request step', async () => {
    setOS('ios');
    expect(await locationPermission()).toBe('askable');
    expect(await requestLocationPermission()).toBe('askable');
    expect(requestMultiple).not.toHaveBeenCalled();
  });

  it('Android reads the permission and remembers "Don\'t ask again"', async () => {
    setOS('android');
    expect(await locationPermission()).toBe('askable');
    check.mockResolvedValueOnce(true);
    expect(await locationPermission()).toBe('granted');

    requestMultiple.mockResolvedValueOnce({
      [FINE]: ANDROID_DENIED,
      [COARSE]: ANDROID_DENIED,
    });
    expect(await requestLocationPermission()).toBe('askable');
    expect(await locationPermission()).toBe('askable');

    requestMultiple.mockResolvedValueOnce({
      [FINE]: NEVER_ASK_AGAIN,
      [COARSE]: NEVER_ASK_AGAIN,
    });
    expect(await requestLocationPermission()).toBe('blocked');
    expect(await locationPermission()).toBe('blocked');

    // Allowed later in Settings: the system check wins.
    check.mockResolvedValueOnce(true);
    expect(await locationPermission()).toBe('granted');
  });

  it('Android: approximate location only is still a yes', async () => {
    setOS('android');
    requestMultiple.mockResolvedValueOnce({
      [FINE]: ANDROID_DENIED,
      [COARSE]: GRANTED,
    });
    expect(await requestLocationPermission()).toBe('granted');
  });
});

/* ---------------------------- the address form ---------------------------- */

let lastForm: AddressForm;
function Harness() {
  const [form, setForm] = useState<AddressForm>(emptyAddress());
  lastForm = form;
  return (
    <AddressFields
      form={form}
      setForm={setForm}
      errors={{}}
      setErrors={() => {}}
      signup
    />
  );
}

const mounted: ReactTestRenderer.ReactTestRenderer[] = [];
afterEach(async () => {
  await act(async () => {
    mounted.splice(0).forEach(r => r.unmount());
  });
});
async function mountForm() {
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(<Harness />);
  });
  mounted.push(r);
  return r;
}
const byId = (r: ReactTestRenderer.ReactTestRenderer, id: string) =>
  r.root.findAll(n => n.props.testID === id)[0];
const tap = async (r: ReactTestRenderer.ReactTestRenderer, id: string) => {
  const node = r.root.findAll(n => n.props.testID === id && n.props.onPress)[0];
  if (!node) {
    throw new Error(`nothing to press: ${id}`);
  }
  await act(async () => {
    await node.props.onPress();
  });
};
const texts = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root
    .findAll(n => (n.type as unknown) === 'Text')
    .map(n => n.children.filter(c => typeof c === 'string').join(''))
    .join(' | ');

describe('address form: use my location', () => {
  it('first time (iOS): explains why, then reads the position (which shows the system prompt)', async () => {
    setOS('ios');
    const r = await mountForm();
    await tap(r, 'use-location');
    expect(byId(r, 'location-prompt')).toBeDefined();
    expect(geo.getCurrentPosition).not.toHaveBeenCalled();
    expect(texts(r)).toContain(i18n.t('customer.address.locPrompt.why2'));

    await tap(r, 'location-continue');
    expect(byId(r, 'location-prompt')).toBeUndefined();
    expect(geo.getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(lastForm.lat).toBe(28.6);
    expect(lastForm.lng).toBe(77.4);
    expect(texts(r)).toContain(i18n.t('customer.address.located'));

    // Next time it is known: no explainer.
    await tap(r, 'use-location');
    expect(byId(r, 'location-prompt')).toBeUndefined();
    expect(geo.getCurrentPosition).toHaveBeenCalledTimes(2);
  });

  it('"Not now" keeps manual entry and asks nothing', async () => {
    const r = await mountForm();
    await tap(r, 'use-location');
    await tap(r, 'location-not-now');
    expect(byId(r, 'location-prompt')).toBeUndefined();
    expect(geo.getCurrentPosition).not.toHaveBeenCalled();
    expect(requestMultiple).not.toHaveBeenCalled();
  });

  it('iOS "Don\'t Allow" at the prompt: a short note, then Settings on the next tap (no endless spinner)', async () => {
    setOS('ios');
    fails(DENIED);
    const r = await mountForm();
    await tap(r, 'use-location');
    await tap(r, 'location-continue');
    expect(texts(r)).toContain(i18n.t('customer.address.denied'));
    expect(texts(r)).not.toContain(i18n.t('customer.address.locating'));

    await tap(r, 'use-location');
    expect(byId(r, 'location-settings')).toBeDefined();
    await tap(r, 'location-open-settings');
    expect(openSettings).toHaveBeenCalledTimes(1);
    expect(byId(r, 'location-settings')).toBeUndefined();
  });

  it('iOS allowed later in Settings: the next tap just works', async () => {
    setOS('ios');
    await AsyncStorage.setItem(KEY, 'blocked');
    const r = await mountForm();
    await tap(r, 'use-location');
    expect(byId(r, 'location-settings')).toBeUndefined();
    expect(lastForm.lat).toBe(28.6);
    expect(await AsyncStorage.getItem(KEY)).toBe('granted');
  });

  it('Android: explainer, then the system prompt, then the position', async () => {
    setOS('android');
    const r = await mountForm();
    await tap(r, 'use-location');
    expect(byId(r, 'location-prompt')).toBeDefined();
    await tap(r, 'location-continue');
    expect(requestMultiple).toHaveBeenCalledWith([FINE, COARSE]);
    expect(lastForm.lat).toBe(28.6);
  });

  it('Android "Deny": a note; "Don\'t ask again": Settings next time', async () => {
    setOS('android');
    requestMultiple.mockResolvedValueOnce({
      [FINE]: NEVER_ASK_AGAIN,
      [COARSE]: NEVER_ASK_AGAIN,
    });
    const r = await mountForm();
    await tap(r, 'use-location');
    await tap(r, 'location-continue');
    expect(geo.getCurrentPosition).not.toHaveBeenCalled();
    expect(texts(r)).toContain(i18n.t('customer.address.denied'));

    await tap(r, 'use-location');
    expect(byId(r, 'location-settings')).toBeDefined();
    await tap(r, 'location-type-instead');
    expect(byId(r, 'location-settings')).toBeUndefined();
    expect(openSettings).not.toHaveBeenCalled();
  });

  it('Android already allowed: reads at once', async () => {
    setOS('android');
    check.mockResolvedValue(true);
    const r = await mountForm();
    await tap(r, 'use-location');
    expect(byId(r, 'location-prompt')).toBeUndefined();
    expect(requestMultiple).not.toHaveBeenCalled();
    expect(lastForm.lng).toBe(77.4);
  });

  it('location services off: says so and keeps the form usable', async () => {
    setOS('ios');
    await AsyncStorage.setItem(KEY, 'granted');
    fails(UNAVAILABLE);
    const r = await mountForm();
    await tap(r, 'use-location');
    expect(byId(r, 'location-unavailable')).toBeDefined();
    expect(byId(r, 'use-location').props.accessibilityState.busy).toBe(false);
  });

  it('shows a spinner in place of the icon while reading, and ignores extra taps', async () => {
    setOS('ios');
    await AsyncStorage.setItem(KEY, 'granted');
    let finish!: () => void;
    geo.getCurrentPosition.mockImplementation(success => {
      finish = () => success({ coords: { latitude: 1, longitude: 2 } });
    });
    const r = await mountForm();
    // Not awaited: the read is still going.
    await act(async () => {
      byId(r, 'use-location').props.onPress();
    });
    expect(texts(r)).toContain(i18n.t('customer.address.locating'));
    expect(byId(r, 'use-location').props.accessibilityState.busy).toBe(true);
    await act(async () => {
      byId(r, 'use-location').props.onPress();
    });
    expect(geo.getCurrentPosition).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    expect(lastForm.lat).toBe(1);
  });
});
