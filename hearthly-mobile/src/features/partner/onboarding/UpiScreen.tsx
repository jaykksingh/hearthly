import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Card,
  PrimaryButton,
  Screen,
  SecondaryButton,
  StickyFooter,
  TextField,
  Title,
} from '@/shared/components';
import { env } from '@/config/env';
import { localizeProper } from '@/shared/format';
import { useLang } from '@/shared/hooks/useLang';
import { colors, spacing } from '@/shared/theme';
import type { PartnerOnboardingParamList } from '@/types';
import { goPartnerReview } from '@/navigation/flow';
import { Banner } from '@/shared/components';
import { PartnerStepHeader } from '../PartnerStepHeader';
import { partnerClip } from '../clips';
import { onboardingSample } from '../data';
import { isValidUpiFormat } from '../trade';

type Problem = { kind: 'invalid' } | { kind: 'mismatch'; name: string };

/** P05: UPI ID with invalid and name-mismatch states, then submit (PAR-KYC-04). */
export default function UpiScreen({
  navigation,
}: NativeStackScreenProps<PartnerOnboardingParamList, 'Upi'>) {
  const { t } = useTranslation();
  const { lang } = useLang();
  const [upi, setUpi] = useState('');
  const [verifiedId, setVerifiedId] = useState<string | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);

  const verified = !!verifiedId && verifiedId === upi.trim();

  const onChange = (v: string) => {
    setUpi(v);
    setProblem(null);
  };

  // Static check: format only; ids starting "mismatch" show the name-mismatch state.
  const check = () => {
    const id = upi.trim();
    if (!isValidUpiFormat(id)) {
      setProblem({ kind: 'invalid' });
      return;
    }
    if (id.toLowerCase().startsWith('mismatch')) {
      setProblem({ kind: 'mismatch', name: 'Suresh Verma' });
      return;
    }
    setProblem(null);
    setVerifiedId(id);
  };

  const submit = () => goPartnerReview();

  const fieldError =
    problem?.kind === 'invalid'
      ? t('partner.upi.invalid')
      : problem?.kind === 'mismatch'
      ? `${t('partner.upi.mismatch', { name: problem.name })}${
          env.helpline
            ? ` ${t('common.helplineCall', { number: env.helpline })}`
            : ''
        }`
      : null;

  return (
    <Screen
      scroll
      gutter={spacing.signupGutter}
      gap={18}
      header={
        <PartnerStepHeader
          step={4}
          clip={partnerClip('upi')}
          onBack={
            navigation.canGoBack() ? () => navigation.goBack() : undefined
          }
        />
      }
      footer={
        <StickyFooter>
          {verified ? (
            <PrimaryButton
              variant="partner"
              title={t('partner.upi.submit')}
              onPress={submit}
            />
          ) : (
            <PrimaryButton
              variant="partner"
              title={t('partner.upi.check')}
              disabled={upi.trim().length === 0}
              onPress={check}
            />
          )}
        </StickyFooter>
      }
    >
      <View>
        <Title>{t('partner.upi.title')}</Title>
        <AppText variant="bodyS" color={colors.textMuted}>
          {t('partner.upi.subtitle')}
        </AppText>
      </View>

      <TextField
        partner
        label={t('partner.upi.label')}
        placeholder={t('partner.upi.placeholder')}
        value={upi}
        onChangeText={onChange}
        error={fieldError}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
      />

      {verified ? (
        <Banner
          tone="success"
          message={t('partner.upi.bankName', {
            name: localizeProper(onboardingSample.upiName, lang),
          })}
        />
      ) : null}

      <Card style={styles.where}>
        <AppText variant="bodyLBold">{t('partner.upi.whereTitle')}</AppText>
        <AppText variant="bodyS">1. {t('partner.upi.where1')}</AppText>
        <AppText variant="bodyS">2. {t('partner.upi.where2')}</AppText>
        <AppText variant="bodyS">
          3. {t('partner.upi.where3', { example: 'name@bank' })}
        </AppText>
        {/* TODO: link the real 1-minute help video once it exists. */}
        <SecondaryButton
          compact
          icon="play"
          title={t('partner.upi.video')}
          onPress={() => {}}
          disabled
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({ where: { gap: 6 } });
