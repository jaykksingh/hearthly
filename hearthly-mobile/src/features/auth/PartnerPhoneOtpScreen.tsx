import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  Icon,
  OtpField,
  PhoneField,
  PrimaryButton,
  Screen,
  StickyFooter,
  TextField,
  Title,
} from '@/shared/components';
import {
  formatCountdown,
  isValidIndianMobile,
  nationalDigits,
} from '@/shared/format';
import { isLanguage } from '@/shared/i18n/language';
import { colors, spacing } from '@/shared/theme';
import { isApiError } from '@/services/api';
import type { AuthStackParamList } from '@/types';
import { PartnerStepHeader } from '../partner/PartnerStepHeader';
import { partnerClip } from '../partner/clips';
import { requestOtp } from './api';
import { authErrorMessage, lockedMessage } from './errors';
import { RESEND_SECONDS } from './useOtpEntry';
import { useOtpSignIn } from './useOtpSignIn';

/** "98765 43210" or "camp-7", as the API stores referral codes. */
const cleanReferral = (s: string) => s.replace(/[\s+]/g, '').toUpperCase();

/**
 * P02 (PAR-ONB-02): phone and OTP on one screen, with an optional referral by a
 * fellow worker. The number and referral are locked once the code is sent;
 * "Change" opens them again. A new worker continues to Trade, a returning one
 * to their application or Home (the API's next_step).
 */
export default function PartnerPhoneOtpScreen({
  navigation,
}: NativeStackScreenProps<AuthStackParamList, 'PartnerPhoneOtp'>) {
  const { t, i18n } = useTranslation();
  const [digits, setDigits] = useState('');
  const [referral, setReferral] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [referralInvalid, setReferralInvalid] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const sendCode = () =>
    requestOtp(digits, {
      role: 'partner',
      // The screen has no WhatsApp choice, so nothing is assumed.
      whatsappOptIn: false,
      language: isLanguage(i18n.language) ? i18n.language : undefined,
      referralCode: cleanReferral(referral) || undefined,
    });
  const signIn = useOtpSignIn({ digits: nationalDigits(digits), sendCode });
  const { otp, lang, checking, error, setError, locked, lockedUntil } = signIn;

  const getOtp = async () => {
    if (sending) {
      return;
    }
    const code = cleanReferral(referral);
    const badReferral = code !== '' && !/^[A-Z0-9-]{1,32}$/.test(code);
    const badPhone = !isValidIndianMobile(digits);
    setInvalid(badPhone);
    setReferralInvalid(badReferral);
    if (badPhone || badReferral) {
      return;
    }
    setSending(true);
    signIn.reset();
    try {
      const r = await sendCode();
      otp.send(r.resend_after_s);
      setSent(true);
    } catch (e) {
      const wait = Number(isApiError(e) ? e.details?.retry_after_s : NaN);
      if (
        isApiError(e) &&
        e.code === 'OTP_RESEND_TOO_SOON' &&
        wait <= RESEND_SECONDS
      ) {
        // A code was sent moments ago: enter that one.
        otp.send(wait);
        setSent(true);
      } else if (isApiError(e) && e.code === 'INVALID_PHONE') {
        setInvalid(true);
      } else {
        setError(authErrorMessage(e, t, lang));
      }
    } finally {
      setSending(false);
    }
  };

  const change = () => {
    signIn.reset();
    setSent(false);
  };

  return (
    <Screen
      scroll
      gutter={spacing.signupGutter}
      gap={22}
      header={
        <PartnerStepHeader
          step={1}
          clip={partnerClip('phone')}
          onBack={() => navigation.goBack()}
        />
      }
      footer={
        <StickyFooter>
          {sent ? (
            <PrimaryButton
              variant="partner"
              title={checking ? t('otp.checking') : t('partner.phone.next')}
              loading={checking}
              disabled={otp.code.length !== 6 || locked}
              onPress={() => signIn.submit()}
              testID="partner-otp-verify"
            />
          ) : (
            <PrimaryButton
              variant="partner"
              title={sending ? t('phone.sending') : t('partner.phone.getOtp')}
              loading={sending}
              onPress={getOtp}
              testID="partner-phone-submit"
            />
          )}
        </StickyFooter>
      }
    >
      <Title>{t('partner.phone.title')}</Title>

      <PhoneField
        partner
        label={t('partner.phone.label')}
        value={digits}
        onChange={v => {
          setDigits(v);
          setInvalid(false);
          setError(null);
        }}
        error={invalid ? t('phone.invalid') : null}
        editable={!sent && !sending}
      />

      <TextField
        partner
        label={t('partner.phone.referralLabel')}
        optionalLabel={t('common.optional')}
        placeholder={t('partner.phone.referralPlaceholder')}
        value={referral}
        onChangeText={v => {
          setReferral(v);
          setReferralInvalid(false);
        }}
        error={referralInvalid ? t('partner.phone.referralInvalid') : null}
        editable={!sent && !sending}
        autoCapitalize="characters"
      />

      {sent ? (
        <View style={styles.otp}>
          <View style={styles.labelRow}>
            <AppText variant="bodySemibold" style={styles.flex}>
              {t('partner.phone.otpLabel')}
            </AppText>
            <Pressable
              accessibilityRole="button"
              disabled={checking}
              onPress={change}
              style={styles.resend}
              testID="partner-phone-change"
            >
              <AppText variant="bodySemibold" color={colors.leafText}>
                {t('otp.change')}
              </AppText>
            </Pressable>
          </View>
          <OtpField
            partner
            value={otp.code}
            onChange={c => {
              otp.setCode(c);
              if (c.length > 0) {
                setError(null);
              }
            }}
            onComplete={c => signIn.submit(c)}
            error={!!error || locked}
            disabled={checking || locked}
            accessibilityLabel={t('otp.groupLabel')}
            autoFocus
          />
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
        </View>
      ) : null}

      {locked && lockedUntil !== null ? (
        <Banner
          tone="danger"
          icon="lock"
          title={t('otp.lockedTitle')}
          message={lockedMessage(lockedUntil, t, lang)}
          testID="partner-otp-locked"
        />
      ) : error ? (
        <Banner tone="danger" message={error} testID="partner-phone-error" />
      ) : signIn.unlocked ? (
        <Banner tone="info" message={t('otp.unlocked')} />
      ) : null}

      {!sent || locked ? null : otp.canResend || signIn.unlocked ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ busy: signIn.resending }}
          disabled={signIn.resending}
          onPress={signIn.resend}
          style={styles.resend}
          testID="partner-otp-resend"
        >
          <AppText variant="bodySemibold" color={colors.leafText}>
            {signIn.resending ? t('otp.resending') : t('otp.resend')}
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
  flex: { flex: 1 },
  otp: { gap: 8 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  ok: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  resend: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
});
