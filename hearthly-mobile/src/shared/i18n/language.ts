import AsyncStorage from '@react-native-async-storage/async-storage';
import i18n from './index';
import type { Language } from '@/types';

export const LANGUAGE_KEY = 'hearthly.language';

export const isLanguage = (v: unknown): v is Language =>
  v === 'en' || v === 'hi';

/** Reads the persisted choice (PLT-I18N-01). Returns null if none. */
export async function loadStoredLanguage(): Promise<Language | null> {
  try {
    const v = await AsyncStorage.getItem(LANGUAGE_KEY);
    return isLanguage(v) ? v : null;
  } catch {
    return null;
  }
}

/** Applies the stored language at startup; no restart needed to switch. */
export async function initLanguage(): Promise<Language> {
  const stored = await loadStoredLanguage();
  const lng = stored ?? 'en';
  if (i18n.language !== lng) {
    await i18n.changeLanguage(lng);
  }
  return lng;
}

/** Switch language now and persist it on the device (AsyncStorage). */
export async function setLanguage(lng: Language) {
  await i18n.changeLanguage(lng);
  try {
    await AsyncStorage.setItem(LANGUAGE_KEY, lng);
  } catch {
    // Persisting is best effort; the in-memory language is already applied.
  }
}
