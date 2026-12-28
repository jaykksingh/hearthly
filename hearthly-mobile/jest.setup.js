/* eslint-env jest */
jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map();
  const storage = {
    getItem: async k => (store.has(k) ? store.get(k) : null),
    setItem: async (k, v) => {
      store.set(k, v);
    },
    removeItem: async k => {
      store.delete(k);
    },
    getAllKeys: async () => [...store.keys()],
    clear: async () => store.clear(),
  };
  return { __esModule: true, default: storage };
});
jest.mock('react-native-image-picker', () => ({
  launchCamera: jest.fn(async () => ({ didCancel: true })),
  launchImageLibrary: jest.fn(async () => ({ didCancel: true })),
}));
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('@react-native-community/geolocation', () => ({
  __esModule: true,
  default: {
    requestAuthorization: jest.fn(success => success()),
    getCurrentPosition: jest.fn(success =>
      success({ coords: { latitude: 28.6, longitude: 77.4 } }),
    ),
  },
}));
jest.mock('@react-native-firebase/app', () => ({
  __esModule: true,
  getApp: jest.fn(() => ({})),
  getApps: jest.fn(() => [{}]),
}));
jest.mock('@react-native-firebase/messaging', () => ({
  __esModule: true,
  getMessaging: jest.fn(() => ({})),
  getToken: jest.fn(async () => 'test-fcm-token'),
  deleteToken: jest.fn(async () => {}),
  onMessage: jest.fn(() => () => {}),
  onNotificationOpenedApp: jest.fn(() => () => {}),
  getInitialNotification: jest.fn(async () => null),
  onTokenRefresh: jest.fn(() => () => {}),
  requestPermission: jest.fn(async () => 1),
  setBackgroundMessageHandler: jest.fn(),
  AuthorizationStatus: {
    NOT_DETERMINED: -1,
    DENIED: 0,
    AUTHORIZED: 1,
    PROVISIONAL: 2,
  },
}));
// Android native module (PhoneNumberHintModule); default: no number available.
require('react-native').NativeModules.PhoneNumberHint = {
  requestPhoneNumberHint: jest.fn(async () => null),
};
// hearthly-api base URL in tests (builds read API_URL from .env). Only apiUrl is
// replaced; every test stubs fetch, so nothing reaches a network.
jest.mock('@/config/env', () => {
  const actual = jest.requireActual('@/config/env');
  return { env: { ...actual.env, apiUrl: 'http://api.test/api/v1' } };
});
// react-native-keychain (iOS Keychain / Android Keystore): an in-memory store per service.
// Tests read `__items` to see what was stored and with which options.
jest.mock('react-native-keychain', () => {
  const items = new Map();
  const key = opts => (opts && opts.service) || 'default';
  return {
    __esModule: true,
    __items: items,
    ACCESSIBLE: {
      AFTER_FIRST_UNLOCK: 'AccessibleAfterFirstUnlock',
      AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY:
        'AccessibleAfterFirstUnlockThisDeviceOnly',
    },
    STORAGE_TYPE: { AES_GCM_NO_AUTH: 'KeystoreAESGCM_NoAuth' },
    setGenericPassword: jest.fn(async (username, password, opts) => {
      items.set(key(opts), { username, password, options: opts });
      return { service: key(opts), storage: 'KeystoreAESGCM_NoAuth' };
    }),
    getGenericPassword: jest.fn(async opts => {
      const it = items.get(key(opts));
      return it
        ? { username: it.username, password: it.password, service: key(opts) }
        : false;
    }),
    resetGenericPassword: jest.fn(async opts => items.delete(key(opts))),
  };
});
