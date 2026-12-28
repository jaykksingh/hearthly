import { NativeModules, Platform } from 'react-native';

type PhoneHintModule = {
  requestPhoneNumberHint(): Promise<string | null>;
};

/**
 * Normalises a phone number to the 10-digit Indian national number: strips
 * `+91` / `91`, a leading `0`, spaces and dashes. Returns null unless the
 * result matches ^[6-9]\d{9}$.
 */
export function normalizeIndianPhone(raw: string | null | undefined) {
  if (!raw) {
    return null;
  }
  let s = raw.replace(/[\s\-().]/g, '');
  if (s.startsWith('+91')) {
    s = s.slice(3);
  } else if (s.startsWith('0091')) {
    s = s.slice(4);
  } else if (s.length === 12 && s.startsWith('91')) {
    s = s.slice(2);
  }
  if (s.length === 11 && s.startsWith('0')) {
    s = s.slice(1);
  }
  return /^[6-9]\d{9}$/.test(s) ? s : null;
}

/**
 * Asks Android (Google Phone Number Hint) for the device's phone number.
 * Resolves to the 10-digit national number or null (iOS, module missing,
 * dismissed, no SIM number, non-Indian or invalid number, any error).
 */
export async function requestPhoneHint(): Promise<string | null> {
  if (Platform.OS !== 'android') {
    return null;
  }
  const mod = NativeModules.PhoneNumberHint as PhoneHintModule | undefined;
  if (!mod?.requestPhoneNumberHint) {
    return null;
  }
  try {
    return normalizeIndianPhone(await mod.requestPhoneNumberHint());
  } catch {
    return null;
  }
}
