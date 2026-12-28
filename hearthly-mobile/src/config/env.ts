import { API_URL, APP_ENV, HELPLINE_NUMBER } from '@env';

/** Build variant. Set by the npm scripts / Xcode / Gradle (see README). */
export type AppVariant = 'staging' | 'prod';

/**
 * Build-time config: the variant, the hearthly-api base URL and the (optional)
 * helpline number shown on help text. There is no Supabase config: the app
 * talks only to hearthly-api.
 */
export const env = {
  /** `prod` only when APP_ENV=prod; local `.env` runs count as staging. */
  appVariant: (APP_ENV === 'prod' ? 'prod' : 'staging') as AppVariant,
  helpline: HELPLINE_NUMBER ?? '',
  /**
   * hearthly-api including `/api/v1`, without a trailing slash. Sign-in and
   * onboarding need it; the rest of the app still runs on static data.
   */
  apiUrl: (API_URL ?? '').trim().replace(/\/+$/, ''),
};
