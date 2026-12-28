// PLT-I18N-04: clip playback for the ListenButton.
//
// TODO(PLT-I18N-04): no real recordings exist yet and no native audio library
// is linked. This stub keeps the player contract (play a clip URL, report when
// it ends, stop) so react-native-sound / react-native-track-player can replace
// the body without touching ListenButton or the screens. It simulates a short
// clip so the playing state can be seen.
const STUB_CLIP_MS = 2500;

type Listener = (url: string | null) => void;

let current: string | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<Listener>();

function emit() {
  listeners.forEach(l => l(current));
}

export function stopClip() {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  current = null;
  emit();
}

export function playClip(url: string) {
  stopClip();
  current = url;
  emit();
  if (__DEV__) {
    console.log('[audio:stub] play', url);
  }
  timer = setTimeout(stopClip, STUB_CLIP_MS);
}

export function subscribeAudio(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const getPlayingClip = () => current;

/**
 * Clip id for a screen (`<lang>/<key>`). No recordings exist yet and no
 * native audio library is linked, so playback is stubbed; the id only
 * identifies which clip a ListenButton would play.
 */
export function clipUrl(key: string, lang: 'hi' | 'en' = 'hi') {
  return `audio/${lang}/${key}.mp3`;
}
