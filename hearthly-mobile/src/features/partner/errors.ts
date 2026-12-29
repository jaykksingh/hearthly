import type { TFunction } from 'i18next';
import { isApiError } from '@/services/api';

/** No network and "too many tries" in their own words; else what this step says. */
export function partnerErrorMessage(
  e: unknown,
  t: TFunction,
  stepMessage: string,
): string {
  if (isApiError(e)) {
    if (e.code === 'NETWORK_ERROR') {
      return t('errors.network');
    }
    if (e.code === 'RATE_LIMITED') {
      return t('errors.busy');
    }
  }
  return stepMessage;
}
