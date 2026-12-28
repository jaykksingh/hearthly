// Photos and voice notes for a booking, kept on the device only (the app is
// UI-only for now, so nothing is uploaded).
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import type { MediaKind } from '@/types';
import { CameraDeniedError } from './selfie';
import type { RecordedVoice } from './voiceRecorder';

export type MediaItem = {
  id: string;
  kind: MediaKind;
  /** Local preview for photos. */
  uri: string | null;
  durationS: number | null;
};

export const MAX_PHOTOS = 5;

let seq = 0;
const nextId = (kind: MediaKind) => `local-${kind}-${++seq}`;

/** Resolves null when the user cancels the picker. */
export async function pickPhoto(
  source: 'camera' | 'library',
): Promise<MediaItem | null> {
  const options = {
    mediaType: 'photo' as const,
    quality: 0.7 as const,
    maxWidth: 1600,
    maxHeight: 1600,
    selectionLimit: 1,
  };
  const shot =
    source === 'camera'
      ? await launchCamera({ ...options, saveToPhotos: false })
      : await launchImageLibrary(options);
  if (shot.didCancel) {
    return null;
  }
  if (shot.errorCode === 'permission') {
    throw new CameraDeniedError(shot.errorMessage);
  }
  const asset = shot.assets?.[0];
  if (shot.errorCode || !asset) {
    throw new Error(shot.errorMessage ?? 'No photo');
  }
  return {
    id: nextId('photo'),
    kind: 'photo',
    uri: asset.uri ?? null,
    durationS: null,
  };
}

export function voiceItem(clip: RecordedVoice): MediaItem {
  return {
    id: nextId('voice'),
    kind: 'voice',
    uri: null,
    durationS: clip.durationS,
  };
}
