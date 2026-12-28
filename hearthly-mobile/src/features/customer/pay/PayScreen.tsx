import { demoFlags, setDemoFlag } from '@/config/demo';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  Card,
  ChoiceChip,
  Icon,
  PrimaryButton,
  Screen,
  SecondaryButton,
  StatusPill,
  StickyFooter,
  TopBar,
} from '@/shared/components';
import { BILL, simulatePay } from '../job/data';
import { useLang } from '@/shared/hooks/useLang';
import { formatPaise, formatTime } from '@/shared/format';
import { colors, radius } from '@/shared/theme';
import type { CustomerStackParamList } from '@/types';
import { totalWithTip } from './logic';
import UpiSheet from './UpiSheet';

type Props = NativeStackScreenProps<CustomerStackParamList, 'JobPay'>;

/** C20 (CUS-PAY-01/02): job done bill, tip, pay with a UPI app or UPI ID. */
export default function PayScreen({ navigation, route }: Props) {
  const { t } = useTranslation();
  const { lang, tx } = useLang();
  const { id } = route.params;
  const bill = BILL;
  const [tip, setTip] = useState(0);
  const [sheet, setSheet] = useState<'apps' | 'id' | null>(null);
  const back = () =>
    navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Tabs');
  const header = <TopBar gutter={20} onBack={back} backLabel={t('common.back')} />;

  const total = totalWithTip(bill.subtotal_paise, tip);
  const first = bill.worker_name.split(' ')[0];
  const material = bill.material;
  const footer = (
    <StickyFooter gutter={20}>
      <PrimaryButton
        title={t('custJob.pay.payAny', { amount: formatPaise(total) })}
        onPress={() => setSheet('apps')}
        testID="pay-any-upi"
      />
      <SecondaryButton
        title={t('custJob.pay.enterId')}
        onPress={() => setSheet('id')}
        testID="pay-upi-id"
      />
      <View style={styles.secure}>
        <Icon name="lock" size={14} color={colors.textMuted} />
        <AppText variant="small" color={colors.textMuted}>
          {t('custJob.pay.secure')}
        </AppText>
      </View>
    </StickyFooter>
  );
  return (
    <Screen scroll gap={16} header={header} footer={footer} testID="pay-screen">
      <View style={styles.done}>
        <View style={styles.tick}>
          <Icon name="done" size={24} color={colors.white} strokeWidth={3} />
        </View>
        <View style={styles.flex}>
          <AppText variant="screenTitle" color={colors.leafText}>
            {t('custJob.pay.jobDone')}
          </AppText>
          <AppText variant="bodyS" color={colors.leafText}>
            {t('custJob.pay.finishedAt', {
              name: first,
              time: formatTime(bill.finished_at, lang),
            })}
          </AppText>
        </View>
      </View>

      <Card style={styles.bill}>
        <AppText variant="eyebrow" color={colors.textMuted}>
          {t('custJob.pay.yourBill')}
        </AppText>
        {bill.lines.map((l, i) => (
          <View key={i} style={styles.line}>
            <AppText variant="body" style={styles.flex}>
              {tx(l.label)}
            </AppText>
            <AppText variant="bodySemibold" tabular>
              {formatPaise(l.amount_paise)}
            </AppText>
          </View>
        ))}
        {material ? (
          <View style={styles.line}>
            <View style={[styles.flex, styles.inline]}>
              <AppText variant="body">{t('custJob.pay.material')}</AppText>
              <StatusPill
                tone={material.status === 'approved' ? 'success' : 'neutral'}
                label={t(`custJob.pay.mat_${material.status}`)}
              />
            </View>
            <AppText
              variant="bodySemibold"
              tabular
              color={material.status === 'approved' ? colors.ink : colors.textMuted}
            >
              {formatPaise(material.amount_paise)}
            </AppText>
          </View>
        ) : null}
        <AppText variant="small" color={colors.textMuted}>
          {t('custJob.pay.atCost')}
        </AppText>
        <View style={[styles.line, styles.totalRow]}>
          <AppText variant="bodySemibold">{t('custJob.bill.total')}</AppText>
          <AppText variant="sectionTitle" tabular testID="bill-subtotal">
            {formatPaise(bill.subtotal_paise)}
          </AppText>
        </View>
      </Card>

      <View style={styles.tips}>
        <AppText variant="bodySemibold">{t('custJob.pay.tipTitle', { name: first })}</AppText>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {bill.tip_options_paise.map(p => (
            <ChoiceChip
              key={p}
              label={p === 0 ? t('custJob.pay.noTip') : formatPaise(p)}
              selected={tip === p}
              onPress={() => setTip(p)}
              testID={`tip-${p}`}
            />
          ))}
        </View>
        <AppText variant="caption" color={colors.leafText}>
          {t('custJob.pay.tipNote', { name: first })}
        </AppText>
      </View>

      <View style={styles.sum}>
        <View style={styles.line}>
          <AppText variant="bodyS" color={colors.onDarkMuted} style={styles.flex}>
            {t('custJob.pay.bill')}
          </AppText>
          <AppText variant="bodyS" color={colors.onDarkMuted} tabular>
            {formatPaise(bill.subtotal_paise)}
          </AppText>
        </View>
        <View style={styles.line}>
          <AppText variant="bodyS" color={colors.onDarkMuted} style={styles.flex}>
            {t('custJob.pay.tip')}
          </AppText>
          <AppText variant="bodyS" color={colors.onDarkMuted} tabular>
            {formatPaise(tip)}
          </AppText>
        </View>
        <View style={[styles.line, styles.sumTotal]}>
          <AppText variant="bodySemibold" color={colors.white} style={styles.flex}>
            {t('custJob.pay.youPay')}
          </AppText>
          <AppText variant="displayL" color={colors.white} tabular testID="you-pay">
            {formatPaise(total)}
          </AppText>
        </View>
      </View>
      {material?.status === 'rejected' ? (
        <Banner tone="neutral" message={t('custJob.pay.rejectedNote')} />
      ) : null}

      <UpiSheet
        visible={sheet !== null}
        mode={sheet ?? 'apps'}
        amountPaise={total}
        onClose={() => setSheet(null)}
        onPay={async method => {
          if (demoFlags.paymentFails) {
            // Demo: the first attempt fails, the retry goes through.
            setDemoFlag('paymentFails', false);
            throw Object.assign(new Error('Payment failed'), {
              code: 'PAYMENT_FAILED',
            });
          }
          await simulatePay(method);
          setSheet(null);
          navigation.replace('JobPaySuccess', { id, tip_paise: tip });
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  done: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.leafSoft,
    borderWidth: 1,
    borderColor: colors.leaf,
    borderRadius: radius.card,
    padding: 14,
  },
  tick: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.leaf,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bill: { gap: 10 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  totalRow: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10, justifyContent: 'space-between' },
  tips: { gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sum: { backgroundColor: colors.ink, borderRadius: radius.card, padding: 16, gap: 6 },
  sumTotal: { borderTopWidth: 1, borderTopColor: colors.darkSurface, paddingTop: 8 },
  secure: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
});
