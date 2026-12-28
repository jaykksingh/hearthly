import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Icon,
  OtpField,
  PhoneField,
  PrimaryButton,
  Screen,
  StickyFooter,
  TextField,
  Title,
} from '@/shared/components';
import { formatCountdown, isValidIndianMobile } from '@/shared/format';
import { colors, spacing } from '@/shared/theme';
import { goPartnerOnboarding } from '@/navigation/flow';
import type { AuthStackParamList } from '@/types';
import { PartnerStepHeader } from '../partner/PartnerStepHeader';
import { partnerClip } from '../partner/clips';
import { RESEND_SECONDS, useOtpEntry } from './useOtpEntry';

/**
 * P02: phone and OTP on one screen, with an optional referral by a fellow
 * worker. It sits above the OTP boxes and is locked once the code has been
 * "sent". Any 6 digits are accepted.
 */
export default function PartnerPhoneOtpScreen({
  navigation,
}: NativeStackScreenProps<AuthStackParamList, 'PartnerPhoneOtp'>) {
  const { t } = useTranslation();
  const [digits, setDigits] = useState('');
  const [referral, setReferral] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [sent, setSent] = useState(false);
  const otp = useOtpEntry({
    initialResendS: RESEND_SECONDS,
    onVerified: goPartnerOnboarding,
  });

  const getOtp = () => {
    if (!isValidIndianMobile(digits)) {
      setInvalid(true);
      return;
    }
    otp.send();
    setSent(true);
  };

  const phoneError = invalid ? t('phone.invalid') : null;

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
              title={t('partner.phone.next')}
              disabled={otp.code.length !== 6}
              onPress={() => otp.verify()}
            />
          ) : (
            <PrimaryButton
              variant="partner"
              title={t('partner.phone.getOtp')}
              onPress={getOtp}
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
        }}
        error={phoneError}
        editable={!sent}
      />

      <TextField
        partner
        label={t('partner.phone.referralLabel')}
        optionalLabel={t('common.optional')}
        placeholder={t('partner.phone.referralPlaceholder')}
        value={referral}
        onChangeText={setReferral}
        editable={!sent}
        autoCapitalize="characters"
      />

      {sent ? (
        <View style={styles.otp}>
          <AppText variant="bodySemibold">
            {t('partner.phone.otpLabel')}
          </AppText>
          <OtpField
            partner
            value={otp.code}
            onChange={otp.setCode}
            onComplete={c => otp.verify(c)}
            accessibilityLabel={t('otp.groupLabel')}
            autoFocus
          />
          {otp.autofilled ? (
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
          {otp.canResend ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => otp.send()}
              style={styles.resend}
            >
              <AppText variant="bodySemibold" color={colors.leafText}>
                {t('otp.resend')}
              </AppText>
            </Pressable>
          ) : (
            <AppText variant="bodyS" color={colors.textMuted} tabular>
              {t('otp.resendIn', { time: formatCountdown(otp.resendLeft) })}
            </AppText>
          )}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  otp: { gap: 8 },
  ok: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  resend: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
});
