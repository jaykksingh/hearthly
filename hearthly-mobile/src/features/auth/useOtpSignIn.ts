import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { resetAfterSignIn } from '@/navigation/flow';
import { isApiError } from '@/services/api';
import { verifyOtp } from './api';
import { authErrorMessage, lockedUntilOf } from './errors';
import { startSession } from './session';
import { useCountdown, useOtpEntry } from './useOtpEntry';

/** When the API says "locked" without a time: the rule is 15 minutes. */
const LOCK_MS = 15 * 60_000;

/**
 * The OTP step of the customer and the partner sign-in: checks the code
 * (POST /auth/otp/verify), starts the session and opens the next screen; sends
 * a new code; and holds the 15-minute lock with its countdown.
 */
export function useOtpSignIn({
  digits,
  initialResendS,
  sendCode,
}: {
  digits: string;
  initialResendS?: number;
  /** POST /auth/otp with this screen's options. */
  sendCode: () => Promise<{ resend_after_s: number }>;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'hi' ? 'hi' : 'en';
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** When the lock ends (epoch ms), or null. */
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  // Ticks once a second while locked, so the countdown and the end re-render.
  const lockLeft = useCountdown(lockedUntil);
  // From the clock, not lockLeft: that still holds its old value for the
  // render in which the lock starts.
  const locked = lockedUntil !== null && lockedUntil > Date.now();
  const [unlocked, setUnlocked] = useState(false);
  const otp = useOtpEntry(initialResendS);

  // The lock has run out: the old code is gone, so offer a new one.
  useEffect(() => {
    if (lockedUntil !== null && lockedUntil <= Date.now()) {
      setLockedUntil(null);
      setError(null);
      setUnlocked(true);
    }
  }, [lockedUntil, lockLeft]);

  const lock = (e: unknown) => {
    setLockedUntil(lockedUntilOf(e) ?? Date.now() + LOCK_MS);
    setError(null);
    setUnlocked(false);
    otp.setCode('');
  };

  /** Another number: nothing of the previous one applies. */
  const reset = () => {
    setLockedUntil(null);
    setError(null);
    setUnlocked(false);
    otp.setCode('');
  };

  const submit = async (code: string = otp.code) => {
    if (code.length !== 6 || checking || locked) {
      return;
    }
    setChecking(true);
    setError(null);
    try {
      const r = await verifyOtp(digits, code);
      await startSession({
        session: r.session,
        user: r.user,
        profile: r.profile,
        ...(r.partner ? { partner: r.partner } : {}),
      });
      resetAfterSignIn(r.next_step, r.profile.role);
    } catch (e) {
      if (isApiError(e) && e.code === 'OTP_LOCKED') {
        lock(e);
      } else {
        setError(authErrorMessage(e, t, lang));
        if (isApiError(e) && e.status > 0) {
          // The code was answered: clear the boxes for the next try.
          otp.setCode('');
        }
      }
      setChecking(false);
    }
  };

  const resend = async () => {
    if (resending || locked) {
      return;
    }
    setResending(true);
    try {
      const sent = await sendCode();
      // Only now clear the old message, so nothing blinks while sending.
      setError(null);
      setUnlocked(false);
      otp.send(sent.resend_after_s);
    } catch (e) {
      const wait = Number(isApiError(e) ? e.details?.retry_after_s : NaN);
      if (isApiError(e) && e.code === 'OTP_RESEND_TOO_SOON' && wait <= 60) {
        setError(null);
        otp.send(wait);
      } else if (isApiError(e) && e.code === 'OTP_LOCKED') {
        lock(e);
      } else {
        setError(authErrorMessage(e, t, lang));
      }
    } finally {
      setResending(false);
    }
  };

  return {
    otp,
    lang: lang as 'en' | 'hi',
    checking,
    resending,
    error,
    setError,
    locked,
    lockedUntil,
    unlocked,
    submit,
    resend,
    reset,
  };
}
