import React, { useMemo } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  Card,
  Icon,
  PrimaryButton,
  Screen,
  SecondaryButton,
  StickyFooter,
} from '@/shared/components';
import { makeReceipt } from '../job/data';
import { useLang } from '@/shared/hooks/useLang';
import { formatDate, formatPaise, formatTime } from '@/shared/format';
import { colors } from '@/shared/theme';
import type { CustomerStackParamList } from '@/types';

type Props = NativeStackScreenProps<CustomerStackParamList, 'JobPaySuccess'>;

/** C21 (CUS-PAY-03): payment successful, receipt, then rate. */
export default function PaySuccessScreen({ navigation, route }: Props) {
  const { t } = useTranslation();
  const { lang, tx } = useLang();
  const { id, tip_paise: tip = 0 } = route.params;
  const r = useMemo(() => makeReceipt(tip, Date.now()), [tip]);
  const first = r.worker_name.split(' ')[0];
  const share = async () => {
    try {
      await Share.share({
        message: t('custJob.success.shareText', {
          amount: formatPaise(r.amount_paise),
          ref: r.upi_ref,
        }),
      });
    } catch {
      // closed
    }
  };
  const footer = (
    <StickyFooter gutter={20}>
      <PrimaryButton
        title={t('custJob.success.rate', { name: first })}
        onPress={() => navigation.replace('JobRate', { id })}
        testID="rate-cta"
      />
      <SecondaryButton title={t('custJob.success.invoice')} icon="done" onPress={share} testID="invoice" />
      <SecondaryButton title={t('custJob.success.home')} onPress={() => navigation.navigate('Tabs')} />
    </StickyFooter>
  );
  return (
    <Screen scroll gap={18} footer={footer} contentStyle={styles.pad} testID="pay-success-screen">
      <View style={styles.hero}>
        <View style={styles.tick}>
          <Icon name="done" size={48} color={colors.white} strokeWidth={2.5} />
        </View>
        <AppText variant="heroQuestion" align="center">
          {t('custJob.success.title')}
        </AppText>
        <AppText variant="displayXL" tabular align="center" testID="paid-amount">
          {t('custJob.success.paid', { amount: formatPaise(r.amount_paise) })}
        </AppText>
      </View>
      <Card style={styles.rows}>
        <Row k={t('custJob.success.ref')} v={r.upi_ref} />
        <Row
          k={t('custJob.success.when')}
          v={`${formatDate(r.paid_at, lang)} · ${formatTime(r.paid_at, lang)}`}
        />
        <Row k={t('custJob.success.job')} v={tx(r.job)} />
        <Row k={t('custJob.success.tip')} v={formatPaise(r.tip_paise)} />
      </Card>
      {r.whatsapp_sent ? (
        <Banner tone="success" icon="success" message={t('custJob.success.whatsapp')} />
      ) : null}
      <Banner
        tone="info"
        icon="verified"
        title={t('custJob.success.reworkTitle')}
        message={t('custJob.success.reworkBody', { date: formatDate(r.rework_until, lang) })}
        testID="rework-guarantee"
      />
    </Screen>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <View style={styles.row}>
      <AppText variant="bodyS" color={colors.textMuted}>
        {k}
      </AppText>
      <AppText variant="bodySSemibold" style={styles.val}>
        {v}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingTop: 32 },
  hero: { alignItems: 'center', gap: 6 },
  tick: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.leaf,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  rows: { gap: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  val: { flexShrink: 1, textAlign: 'right' },
});
