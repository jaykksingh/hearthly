import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Keychain from 'react-native-keychain';

/**
 * Where the session (access and refresh tokens, the profile) is kept on the phone:
 * the iOS Keychain and the Android Keystore, through react-native-keychain.
 *
 * - iOS: `AfterFirstUnlockThisDeviceOnly`. Readable once the phone has been unlocked after a
 *   restart (so the app can renew in the background), never backed up to iCloud and never
 *   moved to another phone.
 * - Android: AES-GCM with the key in the Android Keystore (hardware-backed where the phone
 *   has it); the encrypted value lives in the app's private storage and goes with an
 *   uninstall.
 *
 * Nothing else sensitive is stored; the language choice stays in AsyncStorage.
 */
export const SESSION_SERVICE = 'com.hearthly.session';

/** Builds before the Keychain/Keystore kept the session in AsyncStorage under this key. */
export const LEGACY_SESSION_KEY = 'hearthly.session.v1';

/**
 * AsyncStorage is wiped when the app is deleted; the iOS Keychain is not. This marker tells
 * a fresh install apart, so a reinstall never signs in with a session left behind.
 */
export const INSTALL_MARKER = 'hearthly.installed.v1';

const OPTIONS = {
  service: SESSION_SERVICE,
  accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  storage: Keychain.STORAGE_TYPE.AES_GCM_NO_AUTH,
};

/** Only the service matters for reading and deleting. */
const SERVICE = { service: SESSION_SERVICE };

async function clearKeychain() {
  try {
    await Keychain.resetGenericPassword(SERVICE);
  } catch {
    // Nothing stored, or the store is unavailable: either way nothing is readable.
  }
}

/**
 * At startup, before reading: clears what a previous install left in the Keychain, and moves
 * a session from AsyncStorage (older builds) into the Keychain/Keystore, deleting the copy.
 */
async function prepare() {
  let fresh = false;
  let legacy: string | null = null;
  try {
    fresh = (await AsyncStorage.getItem(INSTALL_MARKER)) === null;
    legacy = await AsyncStorage.getItem(LEGACY_SESSION_KEY);
  } catch {
    return;
  }
  if (fresh) {
    await clearKeychain();
  }
  if (legacy) {
    await writeSecureSession(legacy);
  }
  try {
    await AsyncStorage.removeItem(LEGACY_SESSION_KEY);
    await AsyncStorage.setItem(INSTALL_MARKER, '1');
  } catch {
    // Best effort; the next start tries again.
  }
}

/** The stored session (JSON), or null when there is none or it cannot be read. */
export async function readSecureSession(): Promise<string | null> {
  await prepare();
  try {
    const item = await Keychain.getGenericPassword(SERVICE);
    return item ? item.password : null;
  } catch {
    // Unreadable (for example the Keystore key is gone): start signed out, drop the item.
    await clearKeychain();
    return null;
  }
}

/**
 * Stores the session; true when it was written. If the Keychain/Keystore refuses and the
 * stored item can no longer be read either (an Android key the Keystore invalidated, for
 * example after the screen lock changed), the item is deleted and written once more:
 * only a clean item works again. A readable item is never deleted, so the session saved
 * before stays if the write keeps failing. Nothing is ever written anywhere else (never
 * plain storage); the caller keeps the session in memory and tries again (session.ts).
 */
export async function writeSecureSession(json: string): Promise<boolean> {
  try {
    await Keychain.setGenericPassword('session', json, OPTIONS);
    return true;
  } catch {
    // See below.
  }
  try {
    await Keychain.getGenericPassword(SERVICE);
    // Readable: a passing problem (for example the phone is locked). Keep it.
    return false;
  } catch {
    // Unreadable: start a clean item.
  }
  try {
    await Keychain.resetGenericPassword(SERVICE);
    await Keychain.setGenericPassword('session', json, OPTIONS);
    return true;
  } catch {
    return false;
  }
}

export async function clearSecureSession(): Promise<void> {
  await clearKeychain();
  try {
    await AsyncStorage.removeItem(LEGACY_SESSION_KEY);
  } catch {
    // Already gone.
  }
}
