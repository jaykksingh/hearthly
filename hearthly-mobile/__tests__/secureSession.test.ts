import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Keychain from 'react-native-keychain';
import {
  getAuthState,
  restoreSession,
  signOut,
  startSession,
} from '@/features/auth/session';
import {
  INSTALL_MARKER,
  LEGACY_SESSION_KEY,
} from '@/features/auth/secureStore';
import {
  clearDevice,
  mockApi,
  profile,
  seedSession,
  session,
  storedSession,
  storedSessionOptions,
} from '../test-utils/mockApi';

const signedIn = () => ({
  session: session(1),
  user: { id: 'cust-1', phone: '+919876543210' },
  profile: profile({ full_name: 'Anita' }),
});

/** Everything AsyncStorage holds, as text. */
const asyncStorageDump = async () => {
  const keys = await AsyncStorage.getAllKeys();
  const values = await Promise.all(keys.map(k => AsyncStorage.getItem(k)));
  return JSON.stringify(Object.fromEntries(keys.map((k, i) => [k, values[i]])));
};

beforeEach(async () => {
  await clearDevice();
  (Keychain.setGenericPassword as jest.Mock).mockClear();
  await restoreSession();
});

describe('tokens live in the iOS Keychain / Android Keystore, never in AsyncStorage', () => {
  it('stores the session with this-device-only access (iOS) and AES-GCM in the Keystore (Android)', async () => {
    await startSession(signedIn() as never);
    expect(storedSession()).toMatchObject({ session: { refresh_token: 'rt-1' } });
    expect(storedSessionOptions()).toEqual({
      service: 'com.hearthly.session',
      accessible: 'AccessibleAfterFirstUnlockThisDeviceOnly',
      storage: 'KeystoreAESGCM_NoAuth',
    });
    const plain = await asyncStorageDump();
    expect(plain).not.toContain('at-1');
    expect(plain).not.toContain('rt-1');
  });

  it('restores it at the next launch and removes it on log out', async () => {
    await startSession(signedIn() as never);
    await restoreSession();
    expect(getAuthState().status).toBe('signedIn');
    mockApi({ 'POST /auth/sign-out': () => ({ status: 204 }) });
    await signOut();
    expect(storedSession()).toBeNull();
    await restoreSession();
    expect(getAuthState().status).toBe('signedOut');
  });

  it('moves a session saved in AsyncStorage by an older build into the Keychain and deletes the copy', async () => {
    // An older build: session in AsyncStorage, no install marker yet.
    await AsyncStorage.setItem(LEGACY_SESSION_KEY, JSON.stringify(signedIn()));
    await restoreSession();
    expect(getAuthState()).toMatchObject({
      status: 'signedIn',
      profile: { full_name: 'Anita' },
    });
    expect(storedSession()).toMatchObject({ user: { id: 'cust-1' } });
    expect(await AsyncStorage.getItem(LEGACY_SESSION_KEY)).toBeNull();
    expect(await asyncStorageDump()).not.toContain('rt-1');
  });

  it('a reinstall does not sign in with a session the iOS Keychain kept', async () => {
    // Keychain item left behind, but AsyncStorage (and its install marker) was wiped.
    await seedSession(signedIn());
    await AsyncStorage.removeItem(INSTALL_MARKER);
    await restoreSession();
    expect(getAuthState().status).toBe('signedOut');
    expect(storedSession()).toBeNull();
    // Later launches of this install keep their session as usual.
    await startSession(signedIn() as never);
    await restoreSession();
    expect(getAuthState().status).toBe('signedIn');
  });

  it('an unreadable Keychain/Keystore item starts signed out and is dropped', async () => {
    await seedSession(signedIn());
    (Keychain.getGenericPassword as jest.Mock).mockRejectedValueOnce(
      new Error('Could not decrypt'),
    );
    await restoreSession();
    expect(getAuthState().status).toBe('signedOut');
    expect(storedSession()).toBeNull();
  });

  it('if the Keychain refuses a write, the session is never written to plain storage instead', async () => {
    (Keychain.setGenericPassword as jest.Mock).mockRejectedValueOnce(
      new Error('Keystore unavailable'),
    );
    await startSession(signedIn() as never);
    expect(getAuthState().status).toBe('signedIn'); // usable until the app closes
    expect(await asyncStorageDump()).not.toContain('rt-1');
  });
});
