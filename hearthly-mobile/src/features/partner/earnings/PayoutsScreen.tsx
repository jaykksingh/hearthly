import React from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  AppText,
  Card,
  EmptyState,
  Icon,
  Screen,
  SecondaryButton,
  StatusPill,
  StickyFooter,
  TopBar,
} from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { formatPaise } from '@/shared/format';
import { formatTime } from '@/shared/format/datetime';
import { colors } from '@/shared/theme';
import type { PartnerStackParamList } from '@/types';
import { DEMO_NOW, payouts, STATEMENT_URL } from './data';
import {
  failedPayouts,
  groupPayoutsByDay,
  payoutTone,
  weekSent,
} from './logic';
import { DayHeading } from './parts';
import type { Payout, PayoutHistory } from './types';

type Nav = NativeStackNavigationProp<PartnerStackParamList>;

/** P18: payout history with a failed-payout alert (PAR-ERN-02). */
export default function PayoutsScreen() {
  const { t } = useTranslation();
  const nav = useNavigation<Nav>();
  const download = () => {
    // TODO(api): GET /partner/payouts/statement returns the real file link.
    Share.share({ message: STATEMENT_URL }).catch(() => undefined);
  };
  return (
    <Screen
      scroll
      gap={14}
      testID="payouts-screen"
      header={
        <TopBar onBack={() => nav.goBack()} backLabel={t('common.back')} />
      }
      footer={
        <StickyFooter>
          <SecondaryButton
            title={t('partnerEarn.payouts.download')}
            icon="done"
            onPress={download}
            testID="download-statement"
          />
        </StickyFooter>
      }
    >
      <PayoutsBody
        data={payouts}
        onFixUpi={() => nav.navigate('EditDetails')}
      />
    </Screen>
  );
}

export function PayoutsBody({
  data,
  onFixUpi,
}: {
  data: PayoutHistory;
  onFixUpi: () => void;
}) {
  const { t } = useTranslation();
  const { lang, tx } = useLang();
  const week = weekSent(data.items, DEMO_NOW);
  const failed = failedPayouts(data.items);
  const label = (p: Payout) => t(`partnerEarn.payouts.${p.status}`);
  return (
    <>
      <AppText variant="screenTitle">{t('partnerEarn.payouts.title')}</AppText>
      <View style={styles.hero}>
        <View style={styles.flex}>
          <AppText variant="caption" color={colors.onDarkMuted}>
            {t('partnerEarn.payouts.weekSent')}
          </AppText>
          <AppText variant="displayL" color={colors.onDarkMarigold} tabular>
            {formatPaise(week.paise)}
          </AppText>
        </View>
        <AppText variant="small" color={colors.onDarkMuted} align="right">
          {t('partnerEarn.payouts.transfers', { count: week.count })}
          {'\n'}
          {t('partnerEarn.payouts.direct')}
        </AppText>
      </View>

      {failed.map(p => (
        <View key={p.id} style={styles.failed} testID={`failed-${p.id}`}>
          <View style={styles.row}>
            <View style={styles.flex}>
              <AppText variant="bodyLBold" color={colors.roseText}>
                {t('partnerEarn.payouts.failedTitle')}
              </AppText>
              <AppText variant="caption" color={colors.textMuted}>
                {formatTime(p.at, lang)} ·{' '}
                {t('partnerEarn.payouts.utr', { utr: p.utr })}
              </AppText>
            </View>
            <AppText variant="price" color={colors.roseText} tabular>
              {formatPaise(p.amount_paise)}
            </AppText>
          </View>
          {p.failure_reason ? (
            <AppText variant="bodyS" color={colors.roseText}>
              {tx(p.failure_reason)}
            </AppText>
          ) : null}
          <SecondaryButton
            title={t('partnerEarn.payouts.checkUpi')}
            onPress={onFixUpi}
            testID="check-upi"
          />
        </View>
      ))}

      {data.items.length === 0 ? (
        <EmptyState icon="earnings" message={t('partnerEarn.payouts.empty')} />
      ) : (
        groupPayoutsByDay(data.items).map(g => (
          <View key={g.day} style={styles.group}>
            <DayHeading at={g.at} now={DEMO_NOW} />
            <Card style={styles.card}>
              {g.items.map((p, i) => (
                <View
                  key={p.id}
                  style={[styles.row, i > 0 && styles.divider]}
                  testID={`payout-${p.id}`}
                >
                  <View style={styles.flex}>
                    <AppText variant="bodySemibold" tabular>
                      {formatTime(p.at, lang)}
                    </AppText>
                    <AppText variant="small" color={colors.textMuted}>
                      {t('partnerEarn.payouts.utr', { utr: p.utr })}
                    </AppText>
                  </View>
                  <View style={styles.right}>
                    <AppText variant="price" color={colors.leafText} tabular>
                      {formatPaise(p.amount_paise)}
                    </AppText>
                    <StatusPill
                      tone={payoutTone(p.status)}
                      label={label(p)}
                      icon={p.status === 'sent' ? 'done' : undefined}
                    />
                  </View>
                </View>
              ))}
            </Card>
          </View>
        ))
      )}
      {data.upi_masked ? (
        <View style={styles.upi}>
          <Icon name="lock" size={16} color={colors.textMuted} />
          <AppText variant="caption" color={colors.textMuted}>
            {t('partnerEarn.earnings.upi', { id: data.upi_masked })}
          </AppText>
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  hero: {
    backgroundColor: colors.ink,
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 12,
  },
  failed: {
    backgroundColor: colors.roseSoft,
    borderWidth: 1,
    borderColor: colors.rose,
    borderRadius: 14,
    padding: 14,
    gap: 10,
  },
  group: { gap: 6 },
  card: { gap: 10 },
  divider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
  },
  right: { alignItems: 'flex-end', gap: 4 },
  upi: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
