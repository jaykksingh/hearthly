import { launchCamera } from 'react-native-image-picker';

export class CameraDeniedError extends Error {}

/** Photographs the shop bill. Resolves null when the camera is cancelled. */
export async function captureReceipt(): Promise<string | null> {
  const shot = await launchCamera({
    mediaType: 'photo',
    cameraType: 'back',
    quality: 0.7,
    maxWidth: 1600,
    maxHeight: 1600,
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
