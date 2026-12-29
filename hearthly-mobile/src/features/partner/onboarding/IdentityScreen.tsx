import React, { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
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
import { usePartner } from '@/features/auth/session';
import { isApiError } from '@/services/api';
import {
  CameraDeniedError,
  captureSelfie,
  openAppSettings,
} from '@/services/selfie';
import { localizeProper } from '@/shared/format';
import { useLang } from '@/shared/hooks/useLang';
import { colors, spacing } from '@/shared/theme';
import type { PartnerOnboardingParamList } from '@/types';
import { PartnerStepHeader } from '../PartnerStepHeader';
import { partnerClip } from '../clips';
import {
  checkSelfie,
  completeAadhaar,
  givePoliceConsent,
  openIfAlreadySent,
  startAadhaar,
} from '../api';
import { partnerErrorMessage } from '../errors';

/** `working`: a call is running; `waiting`: the person is in DigiLocker. */
type AadhaarStep = 'idle' | 'working' | 'waiting';
type SelfieStep = 'idle' | 'camera' | 'checking' | 'denied';

/**
 * The stand-in DigiLocker of a test API (PROVIDER_MODE=stub) has no page to
 * open, and any code completes it. The real vendor is not chosen yet: its page
 * opens in the browser, and reading the code it sends back to the app comes
 * with that integration.
 */
const isStub = (url: string) => /^https:\/\/[^/]*\.stub\./.test(url);
const STUB_CODE = 'stub';

/**
 * P04 (PAR-KYC-01..03): Aadhaar via DigiLocker, selfie, police consent. What is
 * done comes from the API (usePartner), so someone coming back continues where
 * they stopped.
 */
export default function IdentityScreen({
  navigation,
}: NativeStackScreenProps<PartnerOnboardingParamList, 'Identity'>) {
  const { t } = useTranslation();
  const { lang } = useLang();
  const partner = usePartner();
  const [aadhaar, setAadhaar] = useState<AadhaarStep>('idle');
  const [aadhaarState, setAadhaarState] = useState('');
  const [aadhaarError, setAadhaarError] = useState<string | null>(null);
  const [selfie, setSelfie] = useState<SelfieStep>('idle');
  const [selfieError, setSelfieError] = useState<string | null>(null);
  // Given before, and not used up by a failed police check.
  const consentSaved =
    !!partner?.police_consent_at && partner.police_status !== 'failed';
  const [consent, setConsent] = useState(consentSaved);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const aadhaarDone = partner?.aadhaar_status === 'passed';
  const matched = partner?.selfie_status === 'passed';
  const mismatch = partner?.selfie_status === 'failed';
  const selfieBusy = selfie === 'camera' || selfie === 'checking';
  const canContinue =
    aadhaarDone && matched && consent && !selfieBusy && aadhaar === 'idle';
  const initials = (partner?.kyc_name ?? '')
    .split(' ')
    .map(w => w[0])
    .join('')
    .slice(0, 2);

  const openDigiLocker = async () => {
    setAadhaar('working');
    setAadhaarError(null);
    try {
      const start = await startAadhaar();
      setAadhaarState(start.state);
      if (!isStub(start.redirect_url)) {
        await Linking.openURL(start.redirect_url);
      }
      setAadhaar('waiting');
    } catch (e) {
      setAadhaar('idle');
      if (!(await openIfAlreadySent(e))) {
        setAadhaarError(partnerErrorMessage(e, t, t('errors.generic')));
      }
    }
  };

  const backFromDigiLocker = async () => {
    setAadhaar('working');
    setAadhaarError(null);
    try {
      await completeAadhaar(aadhaarState, STUB_CODE);
      setAadhaar('idle');
    } catch (e) {
      // No signal: the same visit can be finished again. Else start over.
      const offline = isApiError(e) && e.code === 'NETWORK_ERROR';
      setAadhaar(offline ? 'waiting' : 'idle');
      if (!(await openIfAlreadySent(e))) {
        setAadhaarError(
          partnerErrorMessage(e, t, t('partner.identity.aadhaarFailed')),
        );
      }
    }
  };

  const openCamera = async () => {
    if (selfieBusy) {
      return;
    }
    setSelfieError(null);
    if (demoFlags.cameraDenied) {
      setSelfie('denied');
      return;
    }
    setSelfie('camera');
    try {
      const uri = await captureSelfie();
      if (uri) {
        setSelfie('checking');
        await checkSelfie(uri);
      }
      setSelfie('idle');
    } catch (e) {
      if (e instanceof CameraDeniedError) {
        setSelfie('denied');
        return;
      }
      setSelfie('idle');
      if (!(await openIfAlreadySent(e))) {
        setSelfieError(
          partnerErrorMessage(e, t, t('partner.identity.selfieError')),
        );
      }
    }
  };

  const next = async () => {
    if (!canContinue || saving) {
      return;
    }
    setSaveError(null);
    if (!consentSaved) {
      setSaving(true);
      try {
        await givePoliceConsent();
      } catch (e) {
        if (!(await openIfAlreadySent(e))) {
          setSaveError(
            partnerErrorMessage(e, t, t('partner.identity.saveFailed')),
          );
        }
        return;
      } finally {
        setSaving(false);
      }
    }
    navigation.navigate('Upi');
  };

  const ring = matched ? colors.leaf : mismatch ? colors.rose : colors.border;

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
            loading={saving}
            onPress={next}
            testID="identity-next"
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
                {localizeProper(partner?.kyc_name ?? '', lang)} ·{' '}
                {partner?.aadhaar_masked}
              </AppText>
            ) : null}
          </View>
        </View>
        {aadhaar !== 'waiting' ? (
          <SecondaryButton
            compact={aadhaarDone}
            title={
              aadhaarDone
                ? t('partner.identity.aadhaarAgain')
                : t('partner.identity.aadhaarCta')
            }
            icon="verified"
            disabled={aadhaar === 'working'}
            onPress={openDigiLocker}
            testID="aadhaar-start"
          />
        ) : null}
        {aadhaarError ? (
          <Banner tone="danger" message={aadhaarError} testID="aadhaar-error" />
        ) : null}
        {aadhaar === 'waiting' ? (
          <>
            <Banner
              tone="info"
              message={`${t('partner.identity.aadhaarPending')} ${t(
                'partner.identity.aadhaarPendingHelp',
              )}`}
            />
            <SecondaryButton
              title={t('partner.identity.aadhaarReturn')}
              onPress={backFromDigiLocker}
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
            {matched || mismatch ? (
              <AppText variant="bodyLBold">{initials}</AppText>
            ) : (
              <Icon name="photo" size={22} color={colors.textMuted} />
            )}
          </View>
          <View style={styles.flex}>
            <AppText variant="bodyLBold">
              {t('partner.identity.selfieTitle')}
            </AppText>
            {matched && !selfieBusy ? (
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
          {matched ? (
            <SecondaryButton
              compact
              disabled={selfieBusy}
              title={t('partner.identity.retake')}
              onPress={openCamera}
              testID="selfie-retake-matched"
            />
          ) : null}
        </View>
        {!matched && !mismatch && selfie !== 'denied' ? (
          <SecondaryButton
            title={t('partner.identity.selfieCta')}
            icon="photo"
            disabled={!aadhaarDone || selfieBusy}
            onPress={openCamera}
            testID="selfie-start"
          />
        ) : null}
        {selfieError ? (
          <Banner tone="danger" message={selfieError} testID="selfie-error" />
        ) : null}
        {mismatch && selfie !== 'denied' ? (
          <>
            <Banner
              tone="danger"
              message={t('partner.identity.selfieMismatch')}
              testID="selfie-mismatch"
            />
            <SecondaryButton
              title={t('partner.identity.retake')}
              icon="photo"
              disabled={selfieBusy}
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
          // Once given it is recorded; it cannot be taken back here.
          onPress={() => setConsent(c => consentSaved || !c)}
        />
        {saveError ? (
          <Banner tone="danger" message={saveError} testID="consent-error" />
        ) : null}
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
  consent: { gap: 8 },
});
