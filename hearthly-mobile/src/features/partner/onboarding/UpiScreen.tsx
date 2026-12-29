import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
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
import { usePartner } from '@/features/auth/session';
import { resetToPartnerReview } from '@/navigation/flow';
import { isApiError } from '@/services/api';
import { PartnerStepHeader } from '../PartnerStepHeader';
import { partnerClip } from '../clips';
import { openIfAlreadySent, saveUpi, submitApplication } from '../api';
import { partnerErrorMessage } from '../errors';
import { isValidUpiFormat } from '../trade';

type Problem = { kind: 'invalid' } | { kind: 'mismatch'; name: string };

/**
 * P05 (PAR-KYC-04): the UPI ID is checked by the API (format, then the bank's
 * name against the Aadhaar name; a mismatch keeps what was typed), then the
 * application is sent.
 */
export default function UpiScreen({
  navigation,
}: NativeStackScreenProps<PartnerOnboardingParamList, 'Upi'>) {
  const { t } = useTranslation();
  const { lang } = useLang();
  const partner = usePartner();
  const [upi, setUpi] = useState(partner?.upi_id ?? '');
  const [problem, setProblem] = useState<Problem | null>(
    partner?.upi_status === 'failed' && partner.upi_name
      ? { kind: 'mismatch', name: partner.upi_name }
      : null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const verified =
    partner?.upi_status === 'passed' && partner.upi_id === upi.trim();

  const onChange = (v: string) => {
    setUpi(v);
    setProblem(null);
    setError(null);
  };

  /** Asks the bank for the name behind the ID and compares it with the Aadhaar. */
  const check = async () => {
    const id = upi.trim();
    if (!isValidUpiFormat(id)) {
      setProblem({ kind: 'invalid' });
      return;
    }
    setBusy(true);
    setProblem(null);
    setError(null);
    try {
      await saveUpi(id);
    } catch (e) {
      if (isApiError(e) && e.code === 'UPI_INVALID') {
        setProblem({ kind: 'invalid' });
      } else if (isApiError(e) && e.code === 'UPI_NAME_MISMATCH') {
        setProblem({
          kind: 'mismatch',
          name: String(e.details?.upi_name ?? ''),
        });
      } else if (!(await openIfAlreadySent(e))) {
        setError(partnerErrorMessage(e, t, t('errors.generic')));
      }
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await submitApplication();
      resetToPartnerReview();
    } catch (e) {
      const missing = isApiError(e) ? e.details?.missing : undefined;
      if (Array.isArray(missing)) {
        setError(
          t('partner.upi.incomplete', {
            items: missing.map(m => t(`partner.upi.missing.${m}`)).join(', '),
          }),
        );
      } else if (!(await openIfAlreadySent(e))) {
        setError(partnerErrorMessage(e, t, t('partner.upi.submitFailed')));
      }
    } finally {
      setBusy(false);
    }
  };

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
              loading={busy}
              onPress={submit}
              testID="upi-submit"
            />
          ) : (
            <PrimaryButton
              variant="partner"
              title={t('partner.upi.check')}
              disabled={upi.trim().length === 0}
              loading={busy}
              onPress={check}
              testID="upi-check"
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
        editable={!busy}
      />

      {error ? (
        <Banner tone="danger" message={error} testID="upi-error" />
      ) : null}

      {verified ? (
        <Banner
          tone="success"
          message={t('partner.upi.bankName', {
            name: localizeProper(partner?.upi_name ?? '', lang),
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
