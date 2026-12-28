import { PermissionsAndroid, Platform } from 'react-native';
import { getApps } from '@react-native-firebase/app';
import {
  AuthorizationStatus,
  deleteToken,
  getMessaging,
  getToken,
  onMessage,
  onTokenRefresh,
  requestPermission,
  setBackgroundMessageHandler,
  type RemoteMessage,
} from '@react-native-firebase/messaging';

/**
 * Firebase Cloud Messaging on the phone (PLT-INF-10).
 *
 * Firebase starts natively only when the build has its config file (see
 * scripts/firebase-config.sh); without it every function here does nothing.
 * Push is best effort: nothing here throws.
 *
 * The FCM token is not sent to hearthly-api yet: the device registration
 * route (POST /devices) arrives with push devices in M2 (Task 4). Until then
 * the token is kept in memory and logged in debug builds for test sends.
 */

export type PushNotice = { id: string; title: string; body: string };

const listeners = new Set<(notice: PushNotice) => void>();
let currentToken: string | null = null;

const log = (...args: unknown[]) => {
  if (__DEV__) {
    console.log('[push]', ...args);
  }
};

/** True when the native Firebase app was configured for this build. */
export function pushAvailable(): boolean {
  try {
    return getApps().length > 0;
  } catch {
    return false;
  }
}

/** The FCM token of this phone while someone is signed in, else null. */
export const getPushToken = () => currentToken;

/** Foreground messages, which the OS does not draw (the in-app banner). */
export function subscribeToPush(fn: (notice: PushNotice) => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Android 13+ asks for POST_NOTIFICATIONS; iOS asks through FCM. */
async function askPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    if (Number(Platform.Version) < 33) {
      return true;
    }
    const res = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
    );
    return res === PermissionsAndroid.RESULTS.GRANTED;
  }
  const status = await requestPermission(getMessaging());
  return (
    status === AuthorizationStatus.AUTHORIZED ||
    status === AuthorizationStatus.PROVISIONAL
  );
}

/**
 * After sign-in: asks for permission, gets the FCM token and listens for
 * foreground messages and token changes. Returns a function that stops the
 * listeners (it does not delete the token; see stopPush).
 */
export async function startPush(): Promise<() => void> {
  if (!pushAvailable()) {
    log('Firebase is not configured in this build; push is off');
    return () => {};
  }
  try {
    const messaging = getMessaging();
    if (!(await askPermission())) {
      log('notification permission denied');
    }
    currentToken = await getToken(messaging);
    log('token:', currentToken);
    const stopRefresh = onTokenRefresh(messaging, token => {
      currentToken = token;
      log('token refreshed:', token);
    });
    const stopMessages = onMessage(messaging, async message => {
      const notice: PushNotice = {
        id: message.messageId ?? String(Date.now()),
        title: message.notification?.title ?? '',
        body: message.notification?.body ?? '',
      };
      if (notice.title || notice.body) {
        listeners.forEach(fn => fn(notice));
      }
    });
    return () => {
      stopRefresh();
      stopMessages();
    };
  } catch (e) {
    log('push not started:', e);
    return () => {};
  }
}

/**
 * On log out: deletes this phone's FCM token, so messages meant for the
 * person who signed out stop arriving. The next sign-in gets a new token.
 */
export async function stopPush(): Promise<void> {
  const hadToken = currentToken !== null;
  currentToken = null;
  if (!hadToken || !pushAvailable()) {
    return;
  }
  try {
    await deleteToken(getMessaging());
  } catch (e) {
    log('token not deleted:', e);
  }
}

/**
 * Call once in index.js, outside React, so messages that arrive while the app
 * is in the background or closed are handled (the OS draws notification
 * payloads itself).
 */
export function registerBackgroundPushHandler() {
  if (!pushAvailable()) {
    return;
  }
  try {
    setBackgroundMessageHandler(
      getMessaging(),
      async (message: RemoteMessage) => {
        log('background message:', message.messageId);
      },
    );
  } catch (e) {
    log('background handler not set:', e);
  }
}
