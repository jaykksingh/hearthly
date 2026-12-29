import { Linking } from 'react-native';
import { launchCamera } from 'react-native-image-picker';

export class CameraDeniedError extends Error {}

export const openAppSettings = () => Linking.openSettings();

/**
 * Opens the front camera and resolves with the local photo URI, or null when
 * the user cancels. The photo is a JPEG of at most 1024 px, well under the
 * API's 5 MB; the caller uploads it.
 */
export async function captureSelfie(): Promise<string | null> {
  const shot = await launchCamera({
    mediaType: 'photo',
    cameraType: 'front',
    quality: 0.7,
    maxWidth: 1024,
    maxHeight: 1024,
    saveToPhotos: false,
  });
  if (shot.didCancel) {
    return null;
  }
  if (shot.errorCode === 'permission') {
    throw new CameraDeniedError(shot.errorMessage);
  }
  const uri = shot.assets?.[0]?.uri;
  if (shot.errorCode || !uri) {
    throw new Error(shot.errorMessage ?? 'No photo captured');
  }
  return uri;
}
