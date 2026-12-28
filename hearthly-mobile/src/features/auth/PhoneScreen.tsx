import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  Icon,
  PhoneField,
  PrimaryButton,
  Screen,
  StickyFooter,
  Title,
  TopBar,
} from '@/shared/components';
import { isValidIndianMobile, nationalDigits } from '@/shared/format';
import { isLanguage } from '@/shared/i18n/language';
import {
  colors,
  markerOffset,
  naturalLineHeight,
  radius,
  spacing,
} from '@/shared/theme';
import { isApiError } from '@/services/api';
import type { AuthStackParamList } from '@/types';
import { requestOtp } from './api';
import { authErrorMessage } from './errors';
import { RESEND_SECONDS } from './useOtpEntry';

/**
 * C02 (CUS-AUTH-02): fixed +91, 5+5 formatting, WhatsApp opt-in, inline error.
 * "Get OTP" asks hearthly-api to send the code (POST /auth/otp), then opens
 * the OTP screen.
 */
export default function PhoneScreen({
  navigation,
}: NativeStackScreenProps<AuthStackParamList, 'Phone'>) {
  const { t, i18n } = useTranslation();
  const [digits, setDigits] = useState('');
  const [whatsapp, setWhatsapp] = useState(true);
  const [invalid, setInvalid] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openOtp = (resendAfterS: number) =>
    navigation.navigate('Otp', {
      digits: nationalDigits(digits),
      whatsappOptIn: whatsapp,
      resendAfterS,
    });

  const submit = async () => {
    if (sending) {
      return;
    }
    if (!isValidIndianMobile(digits)) {
      setInvalid(true);
      return;
    }
    setError(null);
    setSending(true);
    try {
      const sent = await requestOtp(digits, {
        whatsappOptIn: whatsapp,
        language: isLanguage(i18n.language) ? i18n.language : undefined,
      });
      openOtp(sent.resend_after_s);
    } catch (e) {
      const wait = Number(isApiError(e) ? e.details?.retry_after_s : NaN);
      if (
        isApiError(e) &&
        e.code === 'OTP_RESEND_TOO_SOON' &&
        wait <= RESEND_SECONDS
      ) {
        // A code was sent moments ago (back and forth): enter that one.
        openOtp(wait);
      } else if (isApiError(e) && e.code === 'INVALID_PHONE') {
        setInvalid(true);
      } else {
        setError(authErrorMessage(e, t, i18n.language === 'hi' ? 'hi' : 'en'));
      }
    } finally {
      setSending(false);
    }
  };

  const fieldError = invalid ? t('phone.invalid') : null;

  return (
    <Screen
      gutter={spacing.signupGutter}
      gap={20}
      header={
        <TopBar
          onBack={() => navigation.goBack()}
          backLabel={t('common.back')}
        />
      }
      footer={
        <StickyFooter>
          <PrimaryButton
            title={sending ? t('phone.sending') : t('phone.cta')}
            loading={sending}
            onPress={submit}
            testID="phone-submit"
          />
          <View style={styles.partnerBox}>
            <AppText variant="caption" color={colors.ink} style={styles.flex}>
              {t('phone.partnerBox')}
            </AppText>
            <Pressable
              accessibilityRole="link"
              onPress={() => navigation.navigate('PartnerLanguage')}
              style={styles.partnerLink}
            >
              <AppText variant="captionSemibold" color={colors.marigoldText}>
                {t('phone.partnerLink')}
              </AppText>
            </Pressable>
          </View>
        </StickyFooter>
      }
    >
      <View style={styles.head}>
        <Title>{t('phone.title')}</Title>
        <AppText variant="body" color={colors.textMuted}>
          {t('phone.subtitle')}
        </AppText>
      </View>
      {error ? (
        <Banner tone="danger" message={error} testID="phone-error" />
      ) : null}
      <PhoneField
        label={t('phone.label')}
        value={digits}
        onChange={v => {
          setDigits(v);
          setInvalid(false);
          setError(null);
        }}
        error={fieldError}
        autoFocus
      />
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: whatsapp }}
        onPress={() => setWhatsapp(v => !v)}
        style={styles.check}
      >
        <View style={[styles.box, whatsapp && styles.boxOn]}>
          {whatsapp ? (
            <Icon name="done" size={14} color={colors.white} strokeWidth={3} />
          ) : null}
        </View>
        <AppText variant="bodyS" style={[styles.flex, styles.checkLabel]}>
          {t('phone.whatsapp')}
        </AppText>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { gap: 6 },
  check: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    minHeight: 44,
  },
  // The label keeps its natural line height and the box is moved down to the
  // middle of its first line, so the two line up on iOS and Android (a 22 px
  // line made iOS draw the text ~3 px above the box).
  checkLabel: { lineHeight: naturalLineHeight('Hind-Regular', 15) },
  box: {
    width: 20,
    height: 20,
    marginTop: markerOffset('Hind-Regular', 15, 20),
    borderRadius: 5,
    borderWidth: 2,
    borderColor: colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: colors.leaf, borderColor: colors.leaf },
  partnerBox: {
    backgroundColor: colors.indigoSoft,
    borderRadius: radius.md,
    paddingVertical: 4,
    paddingLeft: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  partnerLink: {
    minHeight: 44,
    paddingRight: 14,
    justifyContent: 'center',
  },
});
