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
  StatusPill,
  TopBar,
} from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { formatDate, formatPaise } from '@/shared/format';
import { colors } from '@/shared/theme';
import type { CustomerStackParamList } from '@/types';
import { findRegular } from './data';
import type { MandateStatus } from './types';

/** CUS-REG-03: the UPI AutoPay mandate card (UI only). */
export default function MandateScreen({
  navigation,
  route,
}: NativeStackScreenProps<CustomerStackParamList, 'Mandate'>) {
  const { t } = useTranslation();
  const { lang } = useLang();
  const m = findRegular(route.params.id).mandate;
  const [status, setStatus] = useState<MandateStatus>(m.status);
  const [note, setNote] = useState<string | null>(null);
  const tone =
    status === 'active' ? 'success' : status === 'failed' ? 'danger' : 'neutral';

  const set = (s: MandateStatus, msg?: string) => {
    setStatus(s);
    setNote(msg ?? null);
  };

  return (
    <Screen
      scroll
      gap={14}
      testID="mandate-screen"
      header={
        <TopBar
          onBack={() => navigation.goBack()}
          backLabel={t('common.back')}
          title={t('regular.mandate.title')}
        />
      }
    >
      {note ? <Banner tone="success" message={note} /> : null}
      <Card style={styles.card}>
        <View style={styles.top}>
          <AppText variant="sectionTitleS" style={styles.flex}>
            {t('regular.actions.mandate')}
          </AppText>
          <StatusPill tone={tone} label={t(`regular.mandate.status.${status}`)} />
        </View>
        <Line label={t('regular.mandate.cap')} value={formatPaise(m.cap_paise)} />
        <Line
          label={t('regular.mandate.next')}
          value={
            status === 'active' && m.next_debit_on
              ? formatDate(`${m.next_debit_on}T12:00:00+05:30`, lang)
              : t('regular.mandate.none')
          }
        />
        <Line label={t('regular.mandate.upi')} value={m.upi_handle} />
      </Card>
      <AppText variant="caption" color={colors.textMuted}>
        {t('regular.mandate.explain')}
      </AppText>
      {status === 'active' ? (
        <SecondaryButton
          title={t('regular.mandate.pause')}
          onPress={() => set('paused', t('regular.mandate.paused'))}
          testID="mandate-pause"
        />
      ) : status === 'paused' ? (
        <PrimaryButton
          title={t('regular.mandate.resume')}
          onPress={() => set('active', t('regular.mandate.resumed'))}
          testID="mandate-resume"
        />
      ) : status === 'failed' ? (
        <PrimaryButton
          title={t('regular.mandate.retry')}
          onPress={() => set('active')}
        />
      ) : null}
    </Screen>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.top}>
      <AppText variant="caption" color={colors.textMuted} style={styles.flex}>
        {label}
      </AppText>
      <AppText variant="bodySemibold" tabular>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: 12 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
