import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  Card,
  Icon,
  PrimaryButton,
  RadioCard,
  Screen,
  SecondaryButton,
  StickyFooter,
  Title,
} from '@/shared/components';
import { demoFlags } from '@/config/demo';
import { openAppSettings } from '@/services/selfie';
import { localizeProper } from '@/shared/format';
import { useLang } from '@/shared/hooks/useLang';
import { colors, spacing } from '@/shared/theme';
import type { PartnerOnboardingParamList } from '@/types';
import { PartnerStepHeader } from '../PartnerStepHeader';
import { partnerClip } from '../clips';
import { onboardingSample } from '../data';

type AadhaarState = 'idle' | 'pending' | 'done';
type SelfieState =
  | 'idle'
  | 'capturing'
  | 'checking'
  | 'matched'
  | 'mismatch'
  | 'denied';

/**
 * P04: Aadhaar via DigiLocker, selfie, police consent. Every step shows its
 * own states (static demo: the first selfie does not match so the retake
 * state is reachable; nothing completes on its own except the short
 * "checking" pause).
 */
export default function IdentityScreen({
  navigation,
}: NativeStackScreenProps<PartnerOnboardingParamList, 'Identity'>) {
  const { t } = useTranslation();
  const { lang } = useLang();
  const [aadhaar, setAadhaar] = useState<AadhaarState>('idle');
  const [selfie, setSelfie] = useState<SelfieState>('idle');
  const [attempts, setAttempts] = useState(0);
  const [consent, setConsent] = useState(false);
  const aadhaarDone = aadhaar === 'done';
  const selfieDone = selfie === 'matched';
  const canContinue = aadhaarDone && selfieDone && consent;
  const initials = onboardingSample.kycName
    .split(' ')
    .map(w => w[0])
    .join('')
    .slice(0, 2);

  const openCamera = () => {
    setSelfie(demoFlags.cameraDenied ? 'denied' : 'capturing');
  };

  const shutter = () => {
    setSelfie('checking');
    const n = attempts + 1;
    setAttempts(n);
    setTimeout(() => setSelfie(n === 1 ? 'mismatch' : 'matched'), 800);
  };

  const next = () => {
    if (canContinue) {
      navigation.navigate('Upi');
    }
  };

  const ring =
    selfie === 'matched'
      ? colors.leaf
      : selfie === 'mismatch'
      ? colors.rose
      : colors.border;

  return (
    <Screen
      scroll
      gutter={spacing.signupGutter}
      gap={16}
      header={
        <PartnerStepHeader
          step={3}
          clip={partnerClip('identity')}
          onBack={
            navigation.canGoBack() ? () => navigation.goBack() : undefined
          }
        />
      }
      footer={
        <StickyFooter>
          <PrimaryButton
            variant="partner"
            title={t('partner.identity.next')}
            disabled={!canContinue}
            onPress={next}
          />
        </StickyFooter>
      }
    >
      <View>
        <Title>{t('partner.identity.title')}</Title>
        <AppText variant="bodyS" color={colors.textMuted}>
          {t('partner.identity.subtitle')}
        </AppText>
      </View>

      {/* Aadhaar via DigiLocker */}
      <Card style={styles.card} testID="aadhaar-card">
        <View style={styles.doneRow}>
          <View
            style={[
              styles.badge,
              aadhaarDone ? styles.badgeOn : styles.badgeOff,
            ]}
          >
            <Icon
              name="verified"
              size={20}
              color={aadhaarDone ? colors.white : colors.textMuted}
            />
          </View>
          <View style={styles.flex}>
            <AppText variant="bodyLBold">
              {t('partner.identity.aadhaarTitle')}
            </AppText>
            {aadhaarDone ? (
              <AppText variant="bodyS" color={colors.textMuted}>
                {localizeProper(onboardingSample.kycName, lang)} ·{' '}
                {onboardingSample.aadhaarMasked}
              </AppText>
            ) : null}
          </View>
        </View>
        {aadhaar === 'idle' ? (
          <SecondaryButton
            title={t('partner.identity.aadhaarCta')}
            icon="verified"
            onPress={() => setAadhaar('pending')}
            testID="aadhaar-start"
          />
        ) : null}
        {aadhaar === 'pending' ? (
          <>
            <Banner
              tone="info"
              message={`${t('partner.identity.aadhaarPending')} ${t(
                'partner.identity.aadhaarPendingHelp',
              )}`}
            />
            <SecondaryButton
              title={t('partner.identity.aadhaarReturn')}
              onPress={() => setAadhaar('done')}
              testID="aadhaar-return"
            />
          </>
        ) : null}
      </Card>

      {/* Selfie */}
      <Card style={styles.card} testID="selfie-card">
        <View style={styles.doneRow}>
          <View
            style={[styles.photo, { borderColor: ring }]}
            accessibilityLabel={t('partner.identity.selfieTitle')}
            testID="selfie-tile"
          >
            {selfie === 'matched' || selfie === 'mismatch' ? (
              <AppText variant="bodyLBold">{initials}</AppText>
            ) : (
              <Icon name="photo" size={22} color={colors.textMuted} />
            )}
          </View>
          <View style={styles.flex}>
            <AppText variant="bodyLBold">
              {t('partner.identity.selfieTitle')}
            </AppText>
            {selfie === 'matched' ? (
              <AppText variant="bodySSemibold" color={colors.leafText}>
                {t('partner.identity.selfieMatched')}
              </AppText>
            ) : null}
            {selfie === 'checking' ? (
              <AppText variant="bodyS" color={colors.textMuted}>
                {t('partner.identity.selfieChecking')}
              </AppText>
            ) : null}
          </View>
          {selfie === 'matched' ? (
            <SecondaryButton
              compact
              title={t('partner.identity.retake')}
              onPress={openCamera}
              testID="selfie-retake-matched"
            />
          ) : null}
        </View>
        {selfie === 'idle' ? (
          <SecondaryButton
            title={t('partner.identity.selfieCta')}
            icon="photo"
            disabled={!aadhaarDone}
            onPress={openCamera}
            testID="selfie-start"
          />
        ) : null}
        {selfie === 'capturing' ? (
          <>
            <View style={styles.viewfinder} testID="selfie-viewfinder">
              <Icon name="account" size={64} color={colors.textMuted} />
            </View>
            <PrimaryButton
              variant="partner"
              title={t('partner.identity.shutter')}
              onPress={shutter}
              testID="selfie-shutter"
            />
          </>
        ) : null}
        {selfie === 'mismatch' ? (
          <>
            <Banner
              tone="danger"
              message={t('partner.identity.selfieMismatch')}
              testID="selfie-mismatch"
            />
            <SecondaryButton
              title={t('partner.identity.retake')}
              icon="photo"
              onPress={openCamera}
              testID="selfie-retake"
            />
          </>
        ) : null}
        {selfie === 'denied' ? (
          <>
            <Banner
              tone="warning"
              message={t('partner.identity.cameraDenied')}
              testID="selfie-denied"
            />
            <SecondaryButton
              title={t('partner.identity.openSettings')}
              onPress={() => openAppSettings()}
              testID="selfie-settings"
            />
            <SecondaryButton
              title={t('common.retry')}
              onPress={openCamera}
              testID="selfie-retry"
            />
          </>
        ) : null}
      </Card>

      {/* Police consent */}
      <View style={styles.consent}>
        <AppText variant="bodyLBold">
          {t('partner.identity.policeTitle')}
        </AppText>
        <AppText variant="bodyS">{t('partner.identity.policeBody')}</AppText>
        <AppText variant="bodyS" color={colors.textMuted}>
          {t('partner.identity.policeNote')}
        </AppText>
        <RadioCard
          partner
          checkbox
          title={t('partner.identity.policeCheck')}
          selected={consent}
          onPress={() => setConsent(c => !c)}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: 10 },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  badge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeOn: { backgroundColor: colors.leaf },
  badgeOff: { backgroundColor: colors.indigoSoft },
  photo: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 3,
    backgroundColor: colors.indigoSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewfinder: {
    height: 220,
    borderRadius: 14,
    backgroundColor: colors.indigoSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  consent: { gap: 8 },
});
