import { clipUrl } from '@/services/audio';

/**
 * Recorded Hindi instruction clip for a partner screen (PLT-I18N-04).
 * TODO: the recordings do not exist yet; playback is stubbed (see audio.ts).
 */
export const partnerClip = (key: string, lang: 'hi' | 'en' = 'hi') =>
  clipUrl(key, lang);
