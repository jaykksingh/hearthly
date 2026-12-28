import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  BrandStrip,
  Icon,
  IconButton,
  ListenButton,
  PrimaryButton,
  StickyFooter,
  useStatusBarStyle,
} from '@/shared/components';
import { env } from '@/config/env';
import { setLanguage } from '@/shared/i18n/language';
import { colors, radius, spacing } from '@/shared/theme';
import type { AuthStackParamList, Language } from '@/types';
import { partnerClip } from '../partner/clips';

/** P01: Hindi is the default; English is one tap away. Choice persists. */
export default function PartnerLanguageScreen({
  navigation,
}: NativeStackScreenProps<AuthStackParamList, 'PartnerLanguage'>) {
  const { t } = useTranslation();
  useStatusBarStyle('light-content');
  const [selected, setSelected] = useState<Language>('hi');

  // Hindi first: the screen opens in Hindi regardless of the app language.
  useEffect(() => {
    setLanguage('hi');
  }, []);

  const choose = (l: Language) => {
    setSelected(l);
    setLanguage(l);
  };

  const rows: { lng: Language; label: string }[] = [
    { lng: 'hi', label: 'हिंदी' },
    { lng: 'en', label: 'English' },
  ];

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.hero}>
        <BrandStrip />
        <View style={styles.heroBody}>
          <View style={styles.back}>
            <IconButton
              icon="back"
              color={colors.white}
              onPress={() => navigation.goBack()}
              accessibilityLabel={t('common.back')}
            />
          </View>
          <AppText variant="screenTitle" color={colors.onDarkMarigold}>
            Hearthly Partner
          </AppText>
          <AppText variant="heroQuestion" color={colors.white}>
            {t('partner.language.title')}
          </AppText>
          <AppText variant="body" color={colors.onDarkMuted}>
            Choose your language
          </AppText>
        </View>
      </SafeAreaView>

      <View style={styles.body} accessibilityRole="radiogroup">
        {rows.map(r => {
          const on = selected === r.lng;
          return (
            <View key={r.lng} style={styles.row}>
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                onPress={() => choose(r.lng)}
                style={[styles.option, on && styles.optionOn]}
              >
                <AppText variant="price">{r.label}</AppText>
                {on ? (
                  <Icon
                    name="done"
                    size={26}
                    color={colors.leafText}
                    strokeWidth={2.6}
                  />
                ) : null}
              </Pressable>
              <ListenButton
                square
                clipUrl={partnerClip('language', r.lng)}
                accessibilityLabel={
                  r.lng === 'hi'
                    ? t('partner.language.listenHindi')
                    : t('partner.language.listenEnglish')
                }
              />
            </View>
          );
        })}
        <AppText variant="bodyS" color={colors.textMuted}>
          {t('partner.language.hint')}
        </AppText>

        <View style={styles.help}>
          <AppText variant="bodySemibold">
            {t('partner.language.helpTitle')}
          </AppText>
          {env.helpline ? (
            <AppText variant="bodyS">
              {t('common.helplineCall', { number: env.helpline })}
            </AppText>
          ) : null}
          <AppText variant="bodyS">{t('partner.language.helpCamp')}</AppText>
        </View>
      </View>

      <StickyFooter>
        <PrimaryButton
          variant="partner"
          title={t('common.continue')}
          onPress={() => navigation.navigate('PartnerPhoneOtp')}
        />
      </StickyFooter>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  hero: { backgroundColor: colors.ink },
  heroBody: {
    paddingHorizontal: spacing.signupGutter,
    paddingBottom: 22,
    gap: 6,
  },
  back: { marginLeft: -12 },
  body: { flex: 1, gap: 12, padding: spacing.signupGutter },
  row: { flexDirection: 'row', gap: 10 },
  option: {
    flex: 1,
    minHeight: 64,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
  },
  optionOn: {
    borderWidth: 3,
    borderColor: colors.leaf,
    backgroundColor: colors.leafSoft,
  },
  help: {
    marginTop: 'auto',
    backgroundColor: colors.marigoldSoft,
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 2,
  },
});
