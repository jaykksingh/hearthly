import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  BrandStrip,
  Icon,
  type IconName,
  LanguagePill,
  PrimaryButton,
  useStatusBarStyle,
} from '@/shared/components';
import { setLanguage } from '@/shared/i18n/language';
import { colors, spacing } from '@/shared/theme';
import type { AuthStackParamList, Language } from '@/types';
import { clearSessionNotice, useSessionNotice } from './session';

const bullets: { key: string; icon: IconName | 'rupee'; color: string }[] = [
  { key: 'welcome.bullet1', icon: 'verified', color: colors.onDarkLeaf },
  { key: 'welcome.bullet2', icon: 'swap', color: colors.onDarkMarigold },
  { key: 'welcome.bullet3', icon: 'rupee', color: colors.white },
];

export default function WelcomeScreen({
  navigation,
}: NativeStackScreenProps<AuthStackParamList, 'Welcome'>) {
  const { t, i18n } = useTranslation();
  useStatusBarStyle('light-content');
  // Signed out by the app (session refused, ended elsewhere): say why, once.
  const notice = useSessionNotice();
  return (
    <SafeAreaView style={styles.safe}>
      <BrandStrip />
      <View style={styles.langRow}>
        <LanguagePill
          dark
          value={i18n.language as Language}
          onChange={l => setLanguage(l)}
        />
      </View>

      <View style={styles.hero}>
        {notice ? (
          <Banner
            tone="warning"
            icon="lock"
            title={t('welcome.signedOut.title')}
            message={t(`welcome.signedOut.${notice}`)}
            testID="signed-out-notice"
            action={
              <Pressable
                accessibilityRole="button"
                onPress={clearSessionNotice}
                hitSlop={8}
                style={styles.noticeOk}
                testID="signed-out-ok"
              >
                <AppText variant="bodySSemibold" color={colors.marigoldText}>
                  {t('welcome.signedOut.dismiss')}
                </AppText>
              </Pressable>
            }
          />
        ) : null}
        <View style={styles.heading}>
          <AppText variant="displayXL" color={colors.onDarkMarigold}>
            Hearthly
          </AppText>
          <AppText variant="pageTitle" color={colors.white}>
            {t('welcome.headline')}
          </AppText>
        </View>
        <View style={styles.bullets}>
          {bullets.map(b => (
            <View key={b.key} style={styles.bullet}>
              <View style={styles.bulletIcon}>
                {b.icon === 'rupee' ? (
                  <AppText variant="sectionTitle" color={b.color}>
                    ₹
                  </AppText>
                ) : (
                  <Icon name={b.icon} size={22} color={b.color} />
                )}
              </View>
              <AppText variant="body" color={colors.white} style={styles.flex}>
                {t(b.key)}
              </AppText>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.footer}>
        <PrimaryButton
          title={t('welcome.cta')}
          onPress={() => {
            clearSessionNotice();
            navigation.navigate('Phone');
          }}
        />
        {/* TODO: link to the published Terms and Privacy Policy pages. */}
        <AppText variant="small" color={colors.onDarkMuted} align="center">
          {t('welcome.terms', {
            terms: t('welcome.termsLink'),
            privacy: t('welcome.privacyLink'),
          })}
        </AppText>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ink },
  flex: { flex: 1 },
  langRow: { paddingHorizontal: spacing.gutter, paddingTop: 12 },
  hero: {
    flex: 1,
    justifyContent: 'center',
    gap: 28,
    paddingHorizontal: spacing.s28,
  },
  heading: { gap: 10 },
  noticeOk: { alignSelf: 'flex-start', paddingTop: 6, minHeight: 32 },
  bullets: { gap: 16 },
  bullet: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  bulletIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.darkSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    paddingHorizontal: spacing.signupGutter,
    paddingBottom: 16,
    gap: 14,
  },
});
