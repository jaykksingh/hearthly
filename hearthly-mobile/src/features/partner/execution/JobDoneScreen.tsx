import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  Card,
  Icon,
  PrimaryButton,
  Screen,
  StatusPill,
  StickyFooter,
} from '@/shared/components';
import { formatPaise } from '@/shared/format';
import { useLang } from '@/shared/hooks/useLang';
import { colors } from '@/shared/theme';
import type { PartnerStackParamList } from '@/types';
import { DEMO, SAMPLE_JOB as job } from './data';
import type { PaymentSummary } from './types';

type Props = NativeStackScreenProps<PartnerStackParamList, 'JobDone'>;

/** P14 / PAR-JOB-05: summary, payment state, payout and rate customer. */
export default function JobDoneScreen({ route, navigation }: Props) {
  const { assignmentId, materialPaise = 0 } = route.params;
  const { t } = useTranslation();
  const { tx } = useLang();
  const [received, setReceived] = useState(false);

  // Demo: the customer's UPI payment lands a few seconds later, with a tip.
  useEffect(() => {
    const id = setTimeout(() => setReceived(true), DEMO.paymentMs);
    return () => clearTimeout(id);
  }, []);

  const tip = received ? DEMO.tipPaise : 0;
  const p: PaymentSummary = {
    state: received ? 'received' : 'pending',
    work_paise: job.payout_paise,
    material_paise: materialPaise,
    tip_paise: tip,
    total_paise: job.payout_paise + materialPaise + tip,
  };
  const todayEarnings = DEMO.earlierTodayPaise + p.total_paise;
  const name = tx(job.customer);

  return (
    <Screen
      scroll
      gap={14}
      footer={
        <StickyFooter>
          <PrimaryButton
            variant="partner"
            title={t('partnerExec.done.next')}
            onPress={() => navigation.popToTop()}
            testID="next-job"
          />
        </StickyFooter>
      }
    >
      <View style={styles.hero}>
        <View style={styles.tick}>
          <Icon name="done" size={30} color={colors.white} strokeWidth={3} />
        </View>
        <AppText variant="displayL" color={colors.white}>
          {t('partnerExec.done.title')}
        </AppText>
        <AppText variant="bodyL" color={colors.onDarkMuted} align="center">
          {tx(job.title)} · {name}
        </AppText>
      </View>

      <Card style={styles.gap} testID="payment-card">
        <View style={styles.between}>
          <AppText variant="bodyLBold" style={styles.flex}>
            {t('partnerExec.done.payment')}
          </AppText>
          <StatusPill
            tone={received ? 'success' : 'warning'}
            label={t(
              received
                ? 'partnerExec.done.received'
                : 'partnerExec.done.waiting',
            )}
          />
        </View>
        <Row
          label={t('partnerExec.done.work')}
          value={formatPaise(p.work_paise)}
        />
        <Row
          label={t('partnerExec.done.material')}
          value={formatPaise(p.material_paise)}
        />
        {p.tip_paise > 0 ? (
          <Row
            label={t('partnerExec.done.tip')}
            value={formatPaise(p.tip_paise)}
            good
          />
        ) : null}
        <View style={styles.sum}>
          <AppText variant="bodySemibold">
            {t(
              received
                ? 'partnerExec.done.totalGot'
                : 'partnerExec.done.totalDue',
            )}
          </AppText>
          <AppText variant="displayL" tabular testID="done-total">
            {formatPaise(p.total_paise)}
          </AppText>
        </View>
        {!received ? (
          <Banner tone="warning" message={t('partnerExec.done.payingNote')} />
        ) : null}
      </Card>

      {received ? (
        <View style={styles.earn} testID="earnings-card">
          <AppText variant="caption" color={colors.leafText}>
            {t('partnerExec.done.todayEarnings')}
          </AppText>
          <AppText variant="displayL" color={colors.leafText} tabular>
            {formatPaise(todayEarnings)}
          </AppText>
          <AppText variant="bodySemibold" color={colors.leafText}>
            {t('partnerExec.done.payoutBy')}
          </AppText>
        </View>
      ) : null}

      <Card style={styles.rate} testID="rate-card">
        <>
          <AppText variant="bodyLBold">
            {t('partnerExec.done.rate', { name })}
          </AppText>
          <View style={styles.stars}>
            {[1, 2, 3, 4, 5].map(n => (
              <Pressable
                key={n}
                testID={`star-${n}`}
                accessibilityRole="button"
                accessibilityLabel={t('partnerExec.rate.starLabel', { n })}
                onPress={() =>
                  navigation.navigate('RateCustomer', {
                    assignmentId,
                    stars: n,
                  })
                }
                style={styles.star}
              >
                <Icon name="rating" size={36} color={colors.marigold} />
              </Pressable>
            ))}
          </View>
        </>
      </Card>
    </Screen>
  );
}

function Row({
  label,
  value,
  good,
}: {
  label: string;
  value: string;
  good?: boolean;
}) {
  return (
    <View style={styles.between}>
      <AppText variant="body" style={styles.flex}>
        {label}
      </AppText>
      <AppText
        variant="body"
        tabular
        color={good ? colors.leafText : colors.ink}
      >
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { gap: 10 },
  between: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hero: {
    backgroundColor: colors.ink,
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  tick: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.leaf,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sum: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  earn: {
    backgroundColor: colors.leafSoft,
    borderRadius: 14,
    padding: 16,
    gap: 4,
  },
  rate: { alignItems: 'center', gap: 10 },
  stars: { flexDirection: 'row', gap: 4 },
  star: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
