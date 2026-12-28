import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  Icon,
  OtpField,
  PrimaryButton,
  Screen,
  StickyFooter,
  Title,
  TopBar,
} from '@/shared/components';
import { formatCountdown, formatPhone } from '@/shared/format';
import { colors, spacing } from '@/shared/theme';
import {
  resetToCustomerApp,
  resetToCustomerOnboarding,
} from '@/navigation/flow';
import { isApiError } from '@/services/api';
import type { AuthStackParamList } from '@/types';
import { requestOtp, verifyOtp } from './api';
import { authErrorMessage, lockedMessage, lockedUntilOf } from './errors';
import { startSession } from './session';
import { useCountdown, useOtpEntry } from './useOtpEntry';

/** When the API says "locked" without a time: the rule is 15 minutes. */
const LOCK_MS = 15 * 60_000;

/**
 * C03 (CUS-AUTH-03/06): 6 boxes with SMS autofill, 30 s resend. The code is
 * checked by hearthly-api (POST /auth/otp/verify). A new customer continues to
 * Name and Address; a returning one lands on Home. Wrong codes say how many
 * tries are left; the fifth locks the number for 15 minutes. While locked the
 * screen counts down to the time it opens again (no resend, no code entry);
 * after that it offers a new code.
 */
export default function OtpScreen({
  navigation,
  route,
}: NativeStackScreenProps<AuthStackParamList, 'Otp'>) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'hi' ? 'hi' : 'en';
  const { digits, whatsappOptIn, resendAfterS } = route.params;
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** When the lock ends (epoch ms), or null. */
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  // Ticks once a second while locked, so the countdown and the end re-render.
  const lockLeft = useCountdown(lockedUntil);
  // From the clock, not lockLeft: that still holds its old value for the
  // render in which the lock starts.
  const locked = lockedUntil !== null && lockedUntil > Date.now();
  const [unlocked, setUnlocked] = useState(false);
  const otp = useOtpEntry({
    initialResendS: resendAfterS,
    onVerified: () => {},
  });

  // The lock has run out: the old code is gone, so offer a new one.
  useEffect(() => {
    if (lockedUntil !== null && lockedUntil <= Date.now()) {
      setLockedUntil(null);
      setError(null);
      setUnlocked(true);
    }
  }, [lockedUntil, lockLeft]);

  const lock = (e: unknown) => {
    setLockedUntil(lockedUntilOf(e) ?? Date.now() + LOCK_MS);
    setError(null);
    setUnlocked(false);
    otp.setCode('');
  };

  const submit = async (code: string = otp.code) => {
    if (code.length !== 6 || checking || locked) {
      return;
    }
    setChecking(true);
    setError(null);
    try {
      const r = await verifyOtp(digits, code);
      await startSession({
        session: r.session,
        user: r.user,
        profile: r.profile,
      });
      if (r.next_step === 'home') {
        resetToCustomerApp();
      } else {
        resetToCustomerOnboarding();
      }
    } catch (e) {
      if (isApiError(e) && e.code === 'OTP_LOCKED') {
        lock(e);
      } else {
        setError(authErrorMessage(e, t, lang));
        if (isApiError(e) && e.status > 0) {
          // The code was answered: clear the boxes for the next try.
          otp.setCode('');
        }
      }
      setChecking(false);
    }
  };

  const resend = async () => {
    if (resending || locked) {
      return;
    }
    setResending(true);
    try {
      const sent = await requestOtp(digits, { whatsappOptIn });
      // Only now clear the old message, so nothing blinks while sending.
      setError(null);
      setUnlocked(false);
      otp.send(sent.resend_after_s);
    } catch (e) {
      const wait = Number(isApiError(e) ? e.details?.retry_after_s : NaN);
      if (isApiError(e) && e.code === 'OTP_RESEND_TOO_SOON' && wait <= 60) {
        setError(null);
        otp.send(wait);
      } else if (isApiError(e) && e.code === 'OTP_LOCKED') {
        lock(e);
      } else {
        setError(authErrorMessage(e, t, lang));
      }
    } finally {
      setResending(false);
    }
  };

  return (
    <Screen
      gutter={spacing.signupGutter}
      gap={22}
      header={
        <TopBar
          onBack={() => navigation.goBack()}
          backLabel={t('common.back')}
        />
      }
      footer={
        <StickyFooter>
          <PrimaryButton
            title={checking ? t('otp.checking') : t('otp.verify')}
            loading={checking}
            disabled={otp.code.length !== 6 || locked}
            onPress={() => submit()}
            testID="otp-verify"
          />
        </StickyFooter>
      }
    >
      <View style={styles.head}>
        <Title>{t('otp.title')}</Title>
        <AppText variant="body" color={colors.textMuted}>
          {t('otp.sentTo', { phone: formatPhone(digits) })}
          {' · '}
          <AppText
            variant="bodySemibold"
            color={colors.marigoldText}
            onPress={() => navigation.goBack()}
          >
            {t('otp.change')}
          </AppText>
        </AppText>
      </View>

      <OtpField
        value={otp.code}
        onChange={c => {
          otp.setCode(c);
          if (c.length > 0) {
            setError(null);
          }
        }}
        onComplete={c => submit(c)}
        error={!!error || locked}
        disabled={checking || locked}
        accessibilityLabel={t('otp.groupLabel')}
        autoFocus
      />

      {locked && lockedUntil !== null ? (
        <Banner
          tone="danger"
          icon="lock"
          title={t('otp.lockedTitle')}
          message={lockedMessage(lockedUntil, t, lang)}
          testID="otp-locked"
        />
      ) : error ? (
        <Banner tone="danger" message={error} testID="otp-error" />
      ) : unlocked ? (
        <Banner tone="info" message={t('otp.unlocked')} testID="otp-unlocked" />
      ) : null}

      {otp.autofilled && !error ? (
        <View style={styles.ok}>
          <Icon
            name="done"
            size={18}
            color={colors.leafText}
            strokeWidth={2.4}
          />
          <AppText variant="bodySSemibold" color={colors.leafText}>
            {t('otp.autofilled')}
          </AppText>
        </View>
      ) : null}

      {locked ? null : otp.canResend || unlocked ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ busy: resending }}
          disabled={resending}
          onPress={resend}
          style={styles.resend}
          testID="otp-resend"
        >
          <AppText variant="bodySemibold" color={colors.marigoldText}>
            {resending ? t('otp.resending') : t('otp.resend')}
          </AppText>
        </Pressable>
      ) : (
        <AppText variant="bodyS" color={colors.textMuted} tabular>
          {t('otp.resendIn', { time: formatCountdown(otp.resendLeft) })}
        </AppText>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: 6 },
  ok: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  resend: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
});
