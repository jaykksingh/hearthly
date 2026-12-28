import { Linking, PermissionsAndroid, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Geolocation from '@react-native-community/geolocation';

export type Coords = { lat: number; lng: number };

/** The person said no to location (now or before). */
export class LocationDeniedError extends Error {}
/** Permission is fine but no position came (location services off, no fix). */
export class LocationUnavailableError extends Error {}

/**
 * What the app knows about the location permission:
 * - granted: a position can be read;
 * - blocked: the system will not ask again; only Settings can change it
 *   (iOS after one "Don't Allow", Android after "Don't ask again");
 * - askable: not decided yet, or declined on Android (it may ask again).
 */
export type LocationPermission = 'granted' | 'blocked' | 'askable';

/** iOS cannot be asked for the status without a native module, so we remember it. */
const STATE_KEY = 'hearthly.location.permission';

const FINE = PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION;
const COARSE = PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION;

async function remember(state: 'granted' | 'blocked') {
  try {
    await AsyncStorage.setItem(STATE_KEY, state);
  } catch {
    // Only a hint for next time.
  }
}

async function remembered(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(STATE_KEY);
  } catch {
    return null;
  }
}

/** The current permission (see LocationPermission). */
export async function locationPermission(): Promise<LocationPermission> {
  if (Platform.OS === 'android') {
    if (
      (await PermissionsAndroid.check(FINE)) ||
      (await PermissionsAndroid.check(COARSE))
    ) {
      return 'granted';
    }
    return (await remembered()) === 'blocked' ? 'blocked' : 'askable';
  }
  const known = await remembered();
  return known === 'granted' || known === 'blocked' ? known : 'askable';
}

/**
 * Android: shows the system prompt. iOS needs no separate step: the prompt
 * appears when the position is first read (getCurrentCoords).
 */
export async function requestLocationPermission(): Promise<LocationPermission> {
  if (Platform.OS !== 'android') {
    return 'askable';
  }
  const result = await PermissionsAndroid.requestMultiple([FINE, COARSE]);
  const values = Object.values(result);
  if (values.includes(PermissionsAndroid.RESULTS.GRANTED)) {
    await remember('granted');
    return 'granted';
  }
  if (values.includes(PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN)) {
    await remember('blocked');
    return 'blocked';
  }
  return 'askable';
}

/** The app's page in the phone's Settings (to allow location there). */
export const openLocationSettings = () => Linking.openSettings();

/** Never wait longer than this for a position (the iOS prompt may be open). */
const POSITION_TIMEOUT_MS = 30_000;

/**
 * One current position. Reads it directly rather than calling
 * requestAuthorization: on iOS, once the person has said no, that call never
 * answers (the "Fetching location" that never ends), while reading the
 * position fails at once with "denied". On iOS this read also shows the
 * system prompt the first time.
 *
 * Rejects with LocationDeniedError or LocationUnavailableError.
 */
export function getCurrentCoords(): Promise<Coords> {
  return new Promise((resolve, reject) => {
    let done = false;
    const finish = (fn: () => void) => {
      if (!done) {
        done = true;
        clearTimeout(guard);
        fn();
      }
    };
    // A last guard in case the native side never calls back.
    const guard = setTimeout(
      () =>
        finish(() =>
          reject(new LocationUnavailableError('No position in time.')),
        ),
      POSITION_TIMEOUT_MS + 2_000,
    );
    Geolocation.getCurrentPosition(
      pos =>
        finish(() => {
          remember('granted');
          resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        }),
      err =>
        finish(() => {
          if (err.code === 1) {
            // iOS never asks again after a "Don't Allow"; Android tells us
            // separately (requestLocationPermission, "Don't ask again").
            if (Platform.OS === 'ios') {
              remember('blocked');
            }
            reject(new LocationDeniedError(err.message));
          } else {
            reject(new LocationUnavailableError(err.message));
          }
        }),
      {
        enableHighAccuracy: false,
        timeout: POSITION_TIMEOUT_MS,
        maximumAge: 60_000,
      },
    );
  });
}
