import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText, Avatar, Banner, Card, PrimaryButton, SecondaryButton, StatusPill } from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { formatPaise, formatTime } from '@/shared/format';
import { colors, radius } from '@/shared/theme';
import type { JobTracking } from './types';
import { formatElapsed } from './logic';
import { useMaskedContact } from './WorkerSummary';

/** CUS-TRACK-02: timer, pending material bill (or none), checklist. */
export default function InProgressView({
  job,
  now,
  onReviewBill,
}: {
  job: JobTracking;
  now: number;
  onReviewBill: () => void;
}) {
  const { t } = useTranslation();
  const { lang, tx } = useLang();
  const contact = useMaskedContact();
  const bill = job.material_bill;
  return (
    <>
      <View style={styles.dark} testID="job-timer-card">
        <View style={styles.row}>
          <Avatar name={job.worker.name} size={52} />
          <View style={styles.flex}>
            <AppText variant="bodyLBold" color={colors.white}>
              {job.worker.name}
            </AppText>
            <AppText variant="caption" color={colors.onDarkMuted}>
              {t(`booking.trade.${job.worker.trade}`, { defaultValue: job.worker.trade })}
              {job.started_at
                ? ` · ${t('custJob.job.started', { time: formatTime(job.started_at, lang) })}`
                : ''}
            </AppText>
          </View>
          <View style={styles.timer}>
            <AppText variant="displayL" color={colors.white} tabular testID="job-timer">
              {formatElapsed(job.started_at, now)}
            </AppText>
            <AppText variant="small" color={colors.onDarkMuted}>
              {t('custJob.job.onJob')}
            </AppText>
          </View>
        </View>
        <View style={styles.row}>
          <SecondaryButton icon="call" title={t('custJob.job.callMasked')} onPress={() => contact('call')} style={styles.flex} />
          <SecondaryButton icon="help" title={t('custJob.job.help')} onPress={() => contact('message')} style={styles.flex} />
        </View>
        <AppText variant="small" color={colors.onDarkMuted}>
          {t('custJob.track.privacy')}
        </AppText>
      </View>

      {bill?.status === 'pending' ? (
        <View style={styles.bill} testID="bill-card">
          <View style={styles.between}>
            <AppText variant="bodySemibold" style={styles.flex}>
              {t('custJob.job.billWaiting')}
            </AppText>
            <StatusPill tone="warning" label={t('custJob.job.needsApproval')} />
          </View>
          <View style={styles.between}>
            <AppText variant="bodyS" style={styles.flex}>
              {bill.items.map(i => tx(i.name)).join(' + ')}
            </AppText>
            <AppText variant="price" tabular>
              {formatPaise(bill.total_paise)}
            </AppText>
          </View>
          {bill.question_asked ? (
            <AppText variant="caption" color={colors.marigoldText}>
              {t('custJob.job.questionSent')}
            </AppText>
          ) : null}
          <View style={styles.row}>
            <PrimaryButton compact title={t('custJob.job.review')} onPress={onReviewBill} style={styles.flex} testID="review-bill" />
          </View>
        </View>
      ) : bill ? (
        <Banner
          tone={bill.status === 'approved' ? 'success' : 'neutral'}
          message={t(`custJob.job.bill_${bill.status}`, { amount: formatPaise(bill.total_paise) })}
          testID="bill-answered"
        />
      ) : (
        <Banner tone="neutral" icon="info" message={t('custJob.job.noBill')} testID="no-bill" />
      )}

      <Card style={styles.list}>
        <AppText variant="eyebrow" color={colors.textMuted}>
          {t('custJob.job.checklist')}
        </AppText>
        {job.checklist.map(i => (
          <View key={i.id} style={styles.item} accessible accessibilityLabel={`${tx(i.label)}, ${t(`custJob.job.state_${i.state}`)}`}>
            <View
              style={[
                styles.dot,
                i.state === 'done' && styles.dotDone,
                i.state === 'current' && styles.dotCurrent,
              ]}
            />
            <AppText
              variant={i.state === 'current' ? 'bodySemibold' : 'body'}
              color={i.state === 'todo' ? colors.textMuted : colors.ink}
              style={styles.flex}
            >
              {tx(i.label)}
            </AppText>
            {i.done_at ? (
              <AppText variant="small" color={colors.textMuted} tabular>
                {formatTime(i.done_at, lang)}
              </AppText>
            ) : null}
          </View>
        ))}
      </Card>
      <AppText variant="caption" color={colors.textMuted} align="center">
        {t('custJob.job.footer')}
      </AppText>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  dark: { backgroundColor: colors.ink, borderRadius: radius.card, padding: 16, gap: 14 },
  timer: { alignItems: 'flex-end' },
  bill: {
    backgroundColor: colors.marigoldSoft,
    borderColor: colors.marigold,
    borderWidth: 2,
    borderRadius: radius.card,
    padding: 14,
    gap: 10,
  },
  list: { gap: 12 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 28 },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.border },
  dotDone: { backgroundColor: colors.leaf, borderColor: colors.leaf },
  dotCurrent: { borderColor: colors.marigold, borderWidth: 3 },
});
