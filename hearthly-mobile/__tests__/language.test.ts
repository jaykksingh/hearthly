import AsyncStorage from '@react-native-async-storage/async-storage';
import i18n from '@/shared/i18n';
import {
  initLanguage,
  LANGUAGE_KEY,
  setLanguage,
} from '@/shared/i18n/language';

afterEach(async () => {
  await i18n.changeLanguage('en');
  await AsyncStorage.removeItem(LANGUAGE_KEY);
});

describe('language persistence (PLT-I18N-01)', () => {
  it('switches without restart and persists', async () => {
    await setLanguage('hi');
    expect(i18n.language).toBe('hi');
    expect(i18n.t('common.continue')).toBe('आगे बढ़ें');
    expect(await AsyncStorage.getItem(LANGUAGE_KEY)).toBe('hi');
  });
  it('restores the stored language on start', async () => {
    await AsyncStorage.setItem(LANGUAGE_KEY, 'hi');
    expect(await initLanguage()).toBe('hi');
    expect(i18n.language).toBe('hi');
  });
  it('defaults to English when nothing is stored', async () => {
    expect(await initLanguage()).toBe('en');
  });
});
