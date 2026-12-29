import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ApiError,
  apiRequest,
  isApiError,
  type RequestOptions,
} from '@/services/api';
import type { PartnerProfile, Profile } from '@/types';
import {
  clearSecureSession,
  readSecureSession,
  writeSecureSession,
} from './secureStore';

/** A session from POST /auth/otp/verify or /auth/refresh (API_CONTRACT_M1). */
export type Session = {
  access_token: string;
  refresh_token: string;
  /** ISO-8601. */
  expires_at: string;
};

export type SignedIn = {
  session: Session;
  user: { id: string; phone: string };
  profile: Profile;
  /** The worker's application (partner accounts only). */
  partner?: PartnerProfile;
};

export type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | ({ status: 'signedIn' } & SignedIn);

/**
 * Why the app signed the person out on its own, so Welcome can say so:
 * - expired: the API refused the session (refresh token no longer valid);
 * - signed_out_elsewhere: they signed out on another phone (signs out everywhere);
 * - revoked: ended for them (for example by support);
 * - not_saved: this phone could not keep the latest session (Keychain/Keystore).
 */
export type SessionEndReason =
  | 'expired'
  | 'signed_out_elsewhere'
  | 'revoked'
  | 'not_saved';

/*
 * Between launches the session is kept in the iOS Keychain / Android Keystore
 * (secureStore.ts), never in AsyncStorage (CUS-AUTH-07).
 */

/** Renew when the access token has less than this left (contract: a minute). */
const RENEW_MARGIN_MS = 60_000;

/**
 * Set (in AsyncStorage, holds no secret) while the newest session exists only in memory
 * because the Keychain/Keystore refused it. If the app closes before a later write works,
 * the next launch knows the saved session is out of date and can explain a sign-out.
 */
export const UNSAVED_MARKER = 'hearthly.session.unsaved';

/** Retries of a refused write, after the first two tries (secureStore.ts). */
const SAVE_RETRY_MS = [2_000, 10_000, 60_000];

let state: AuthState = { status: 'loading' };
const listeners = new Set<() => void>();
let ended: ((reason: SessionEndReason) => void) | null = null;
let notice: SessionEndReason | null = null;

function set(next: AuthState) {
  state = next;
  listeners.forEach(l => l());
}

export const getAuthState = () => state;

export function subscribeAuth(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The current sign-in state; re-renders when it changes. */
export function useAuth(): AuthState {
  return useSyncExternalStore(subscribeAuth, getAuthState, getAuthState);
}

/**
 * Called when the app signs the person out on its own (the API refused the session,
 * signed out everywhere). App wires it to go back to Welcome.
 */
export function onSessionEnded(
  cb: ((reason: SessionEndReason) => void) | null,
) {
  ended = cb;
}

/** Why the app last signed out on its own, until shown and dismissed (Welcome). */
export const getSessionNotice = () => notice;

export function useSessionNotice(): SessionEndReason | null {
  return useSyncExternalStore(
    subscribeAuth,
    getSessionNotice,
    getSessionNotice,
  );
}

export function clearSessionNotice() {
  if (notice !== null) {
    notice = null;
    listeners.forEach(l => l());
  }
}

const signedInPart = (s: AuthState): SignedIn | null =>
  s.status === 'signedIn'
    ? {
        session: s.session,
        user: s.user,
        profile: s.profile,
        ...(s.partner ? { partner: s.partner } : {}),
      }
    : null;

/* ------------------------------ saving ---------------------------------- */

/** The newest session could not be written yet (kept in memory meanwhile). */
let unsaved = false;
/** UNSAVED_MARKER is set in AsyncStorage. */
let markerSet = false;
/** The saved session at launch may be older than the last one used (see restoreSession). */
let staleAtStart = false;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let retryStep = 0;
let saving: Promise<void> = Promise.resolve();

async function setMarker(on: boolean) {
  markerSet = on;
  try {
    if (on) {
      await AsyncStorage.setItem(UNSAVED_MARKER, '1');
    } else {
      await AsyncStorage.removeItem(UNSAVED_MARKER);
    }
  } catch {
    // Only a hint for the next launch.
  }
}

function cancelRetry() {
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
}

function scheduleRetry() {
  if (retryTimer || retryStep >= SAVE_RETRY_MS.length) {
    return;
  }
  retryTimer = setTimeout(() => {
    retryTimer = null;
    retryStep += 1;
    saveNow();
  }, SAVE_RETRY_MS[retryStep]);
}

/**
 * Writes the current session (or clears it when signed out), one write at a time so an
 * older session can never overwrite a newer one. A refused write keeps the session in
 * memory, sets the marker and tries again: on a timer, when the app goes to the
 * background, and before the next request.
 */
function saveNow(): Promise<void> {
  saving = saving.then(async () => {
    const s = signedInPart(state);
    if (!s) {
      cancelRetry();
      unsaved = false;
      retryStep = 0;
      await clearSecureSession();
      if (markerSet) {
        await setMarker(false);
      }
      return;
    }
    if (await writeSecureSession(JSON.stringify(s))) {
      unsaved = false;
      retryStep = 0;
      cancelRetry();
      if (markerSet) {
        await setMarker(false);
      }
      return;
    }
    if (!unsaved) {
      unsaved = true;
      await setMarker(true);
    }
    scheduleRetry();
  });
  // One failed step must not stop the writes queued after it.
  saving = saving.catch(() => {});
  return saving;
}

/** Before a request: if the last write was refused, try it again first. */
function saveIfPending(): Promise<void> {
  return unsaved ? saveNow() : Promise.resolve();
}

// Going to the background is the last safe moment before the system may close the app.
AppState.addEventListener?.('change', next => {
  if (next !== 'active' && unsaved) {
    saveNow();
  }
});

/* ------------------------------ lifecycle -------------------------------- */

const isSignedIn = (v: unknown): v is SignedIn => {
  const x = v as Partial<SignedIn> | null;
  return (
    !!x &&
    typeof x.session?.access_token === 'string' &&
    typeof x.session?.refresh_token === 'string' &&
    typeof x.session?.expires_at === 'string' &&
    typeof x.user?.id === 'string' &&
    typeof x.profile?.id === 'string'
  );
};

/** True when the last launch ended with a session that was never saved. */
async function lastSaveFailed(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(UNSAVED_MARKER)) !== null;
  } catch {
    return false;
  }
}

/** At startup: the session kept on this phone, if any (CUS-AUTH-01/07). */
export async function restoreSession(): Promise<AuthState> {
  notice = null;
  const stale = await lastSaveFailed();
  // The saved session may be behind; if the API refuses it, endSession says why.
  staleAtStart = stale;
  markerSet = stale;
  try {
    const raw = await readSecureSession();
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (isSignedIn(parsed)) {
      set({ status: 'signedIn', ...parsed });
      return state;
    }
  } catch {
    // Unreadable: start signed out.
  }
  if (stale) {
    // Nothing usable was kept: say why the person has to sign in again.
    notice = 'not_saved';
    await setMarker(false);
  }
  set({ status: 'signedOut' });
  return state;
}

/** After a successful OTP verify. */
export async function startSession(s: SignedIn) {
  notice = null;
  staleAtStart = false;
  set({ status: 'signedIn', ...s });
  await saveNow();
}

/** A newer profile from the API (onboarding, GET /auth/me). */
export async function setProfile(profile: Profile, partner?: PartnerProfile) {
  if (state.status !== 'signedIn') {
    return;
  }
  set({ ...state, profile, ...(partner ? { partner } : {}) });
  await saveNow();
}

/** A newer partner application from the API (every /partner call returns it). */
export async function setPartner(partner: PartnerProfile) {
  // An answer that arrives after signing in as someone else is not theirs.
  if (state.status !== 'signedIn' || state.user.id !== partner.user_id) {
    return;
  }
  set({ ...state, partner });
  await saveNow();
}

/** The signed-in worker's application, or null. Re-renders when it changes. */
export function usePartner(): PartnerProfile | null {
  const auth = useAuth();
  return auth.status === 'signedIn' ? auth.partner ?? null : null;
}

/**
 * Signs out on this phone. `reason` (the app decided, not the person): Welcome explains
 * it and the App callback goes back to Welcome.
 */
async function endSession(reason: SessionEndReason | null) {
  if (state.status === 'signedOut') {
    return;
  }
  if (reason) {
    notice = staleAtStart && reason === 'expired' ? 'not_saved' : reason;
  }
  staleAtStart = false;
  set({ status: 'signedOut' });
  await saveNow();
  if (reason) {
    ended?.(reason);
  }
}

/** Why a 401 ended the session, from the API's details (API_CONTRACT_M1). */
function endReasonOf(e: ApiError): SessionEndReason {
  if (e.details?.reason === 'session_revoked') {
    return e.details?.revoked_because === 'signed_out'
      ? 'signed_out_elsewhere'
      : 'revoked';
  }
  return 'expired';
}

/** The API said the session is over for good (no refresh can help). */
const isFinal = (e: ApiError) => {
  const reason = e.details?.reason;
  return reason === 'session_revoked' || reason === 'session_limit';
};

/* --------------------------- token renewal ------------------------------- */

/**
 * The renewal every request waits for. While it runs, requests do not go out with the old
 * access token: they queue behind it (each awaits this promise, in order) and are sent,
 * or sent again, with the new token once it is in. Only one POST /auth/refresh runs at a
 * time, so the rotated refresh token is never used twice.
 */
let refreshing: Promise<Session> | null = null;
/** After a 429 from the refresh: do not ask again before this (ms). */
let refreshPausedUntil = 0;

const msLeft = (s: Session) => Date.parse(s.expires_at) - Date.now();

const signInAgain = () =>
  new ApiError(401, 'UNAUTHORIZED', 'Sign in to continue.');

/**
 * POST /auth/refresh (or joins the one running). The new session is saved before the
 * queue moves on. A 401 (or a final reason) ends the session; anything else (no
 * network, 429, 503) decides nothing: the session is kept and the error is thrown to
 * every request waiting.
 */
function renew(): Promise<Session> {
  if (refreshing) {
    return refreshing;
  }
  if (state.status !== 'signedIn') {
    return Promise.reject(signInAgain());
  }
  const refreshToken = state.session.refresh_token;
  refreshing = (async () => {
    try {
      const { session } = await apiRequest<{ session: Session }>(
        '/auth/refresh',
        { method: 'POST', body: { refresh_token: refreshToken } },
      );
      if (
        state.status === 'signedIn' &&
        state.session.refresh_token === refreshToken
      ) {
        set({ ...state, session });
        // The old refresh token is now used up: keep the new one before anything else.
        await saveNow();
      }
      refreshPausedUntil = 0;
      return session;
    } catch (e) {
      if (isApiError(e) && e.status === 401) {
        await endSession(endReasonOf(e));
      } else if (isApiError(e) && e.status === 429) {
        const wait = Number(e.details?.retry_after_s);
        refreshPausedUntil =
          Date.now() + (Number.isFinite(wait) && wait > 0 ? wait : 30) * 1000;
      }
      throw e;
    }
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

/**
 * The access token to send now: waits for a renewal in progress (never sends the old
 * token meanwhile), and renews first when the token has under a minute left.
 */
async function currentToken(): Promise<string> {
  if (refreshing) {
    try {
      await refreshing;
    } catch {
      // Decided below from the state: signed out, or the old token is still usable.
    }
  }
  await saveIfPending();
  if (state.status !== 'signedIn') {
    throw signInAgain();
  }
  if (
    msLeft(state.session) < RENEW_MARGIN_MS &&
    Date.now() >= refreshPausedUntil
  ) {
    try {
      return (await renew()).access_token;
    } catch (e) {
      // Busy or offline: the current token may still work for a few seconds.
      if (state.status !== 'signedIn' || msLeft(state.session) <= 0) {
        throw e;
      }
    }
  }
  if (msLeft(state.session) <= 0 && Date.now() < refreshPausedUntil) {
    throw new ApiError(429, 'RATE_LIMITED', 'Please try again shortly.', {
      retry_after_s: Math.ceil((refreshPausedUntil - Date.now()) / 1000),
    });
  }
  return state.session.access_token;
}

/**
 * After a 401 for a request sent with `used`: the token to send it again with. Joins the
 * renewal in progress; if one already finished after this request went out, the newer
 * token is used at once (no second renewal); otherwise this request starts it and the
 * others queue behind.
 */
async function tokenAfter401(used: string): Promise<string> {
  if (refreshing) {
    return (await refreshing).access_token;
  }
  if (state.status !== 'signedIn') {
    throw signInAgain();
  }
  if (state.session.access_token !== used) {
    return state.session.access_token;
  }
  return (await renew()).access_token;
}

/**
 * A call as the signed-in person. Requests queue behind a token renewal; a 401 renews the
 * token once (shared by every request that got one) and sends the request again with the
 * new token. A refused renewal, or a 401 for a brand new token, signs the app out and
 * Welcome says why.
 */
export async function authedRequest<T>(
  path: string,
  opts: Omit<RequestOptions, 'token'> = {},
): Promise<T> {
  const token = await currentToken();
  try {
    return await apiRequest<T>(path, { ...opts, token });
  } catch (e) {
    if (!isApiError(e) || e.status !== 401) {
      throw e;
    }
    if (isFinal(e)) {
      await endSession(endReasonOf(e));
      throw e;
    }
    const fresh = await tokenAfter401(token);
    try {
      return await apiRequest<T>(path, { ...opts, token: fresh });
    } catch (again) {
      if (isApiError(again) && again.status === 401) {
        // Refused even with the newest token: the session is over.
        if (
          state.status === 'signedIn' &&
          state.session.access_token === fresh
        ) {
          await endSession(endReasonOf(again));
        }
      }
      throw again;
    }
  }
}

/**
 * Log out (CUS-AUTH-07): forgets the session on this phone at once, then asks
 * the API to end it (POST /auth/sign-out). The API call is best effort: the
 * phone no longer has the tokens either way.
 */
export async function signOut() {
  if (refreshing) {
    // Use the newest tokens, not ones a renewal in progress is replacing.
    await refreshing.catch(() => {});
  }
  const s = signedInPart(state);
  notice = null;
  await endSession(null);
  if (!s) {
    return;
  }
  try {
    let token = s.session.access_token;
    if (msLeft(s.session) < 10_000) {
      const renewed = await apiRequest<{ session: Session }>('/auth/refresh', {
        method: 'POST',
        body: { refresh_token: s.session.refresh_token },
      });
      token = renewed.session.access_token;
    }
    await apiRequest('/auth/sign-out', { method: 'POST', token });
  } catch {
    // Offline or already ended: nothing more to do on the phone.
  }
}
