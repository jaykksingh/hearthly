import type { TFunction } from 'i18next';
import { isApiError } from '@/services/api';
import { formatCountdown, formatTime, type Lang } from '@/shared/format';

/** When a locked number can try again (the API sends locked_until). */
export function lockedUntilOf(e: unknown): number | null {
  const v = isApiError(e) ? e.details?.locked_until : undefined;
  const ms = typeof v === 'string' ? Date.parse(v) : NaN;
  return Number.isFinite(ms) ? ms : null;
}

/** "…locked… Try again in 14:32 (at 3:45 PM)." */
export function lockedMessage(
  until: string | number,
  t: TFunction,
  lang: Lang,
  now = Date.now(),
): string {
  const ms = typeof until === 'number' ? until : Date.parse(until);
  return t('otp.lockedFor', {
    countdown: formatCountdown(Math.max(0, Math.ceil((ms - now) / 1000))),
    time: formatTime(ms, lang),
  });
}

/**
 * What to tell the person when a sign-in call fails, in their language. The
 * API's own messages are English only, so the app maps the stable codes.
 */
export function authErrorMessage(e: unknown, t: TFunction, lang: Lang): string {
  if (!isApiError(e)) {
    return t('errors.generic');
  }
  const d = e.details ?? {};
  switch (e.code) {
    case 'NETWORK_ERROR':
      return t('errors.network');
    case 'INVALID_PHONE':
      return t('phone.invalid');
    case 'OTP_INVALID':
      return typeof d.attempts_left === 'number'
        ? t('otp.invalid', { count: d.attempts_left })
        : t('otp.invalidNoCount');
    case 'OTP_EXPIRED':
      return t('otp.expired');
    case 'OTP_LOCKED':
      return typeof d.locked_until === 'string'
        ? lockedMessage(d.locked_until, t, lang)
        : t('otp.lockedTitle');
    case 'OTP_RESEND_TOO_SOON':
      return t('otp.tooSoon', {
        count: Math.max(1, Math.ceil(Number(d.retry_after_s ?? 60) / 60)),
      });
    case 'OTP_SEND_FAILED':
      return t('otp.sendFailed');
    case 'RATE_LIMITED':
      return t('errors.busy');
    case 'AUTH_UNAVAILABLE':
      return t('errors.unavailable');
    case 'FORBIDDEN':
      return d.reason === 'partner_account'
        ? t('phone.partnerAccount')
        : d.reason === 'customer_account'
        ? t('phone.customerAccount')
        : t('phone.notAllowed');
    default:
      return t('errors.generic');
  }
}
