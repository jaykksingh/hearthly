import React, { useEffect, useRef, useState } from 'react';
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
  TopBar,
} from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { formatPaise } from '@/shared/format';
import type { CustomerStackParamList } from '@/types';
import { formatSlot } from '../booking/format';
import DevControls from './DevControls';
import InProgressView from './InProgressView';
import MaterialBillSheet from './MaterialBillSheet';
import OnTheWayView from './OnTheWayView';
import { callOffView, hasPendingBill, stageTitleKey } from './logic';
import { useJobState } from './hooks';
import { answerBill } from './data';

type Props = NativeStackScreenProps<CustomerStackParamList, 'JobTrack'>;

/** C17-C19 (CUS-TRACK-01..05): follows a job from on the way to done. */
export default function TrackScreen({ navigation, route }: Props) {
  const { t } = useTranslation();
  const { lang, tx } = useLang();
  const { id } = route.params;
  const { job, setJob, now } = useJobState(id);
  const [sheet, setSheet] = useState(false);
  const prev = useRef<string | null>(null);

  // Opens the bill the moment it arrives; moves on when the job is done.
  useEffect(() => {
    if (!job) {
      return;
    }
    const was = prev.current;
    prev.current = job.stage;
    if (was && was !== job.stage && hasPendingBill(job)) {
      setSheet(true);
    }
    if (was && was !== job.stage && job.stage === 'awaiting_payment') {
      navigation.replace('JobPay', { id });
    }
  }, [job, navigation, id]);

  const back = () =>
    navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Tabs');
  const view = callOffView(job);
  const header = (
    <TopBar
      gutter={20}
      onBack={back}
      backLabel={t('common.back')}
      title={t(`custJob.title.${stageTitleKey(job.stage)}`, {
        trade: t(`booking.trade.${job.worker.trade}`, { defaultValue: job.worker.trade }),
      })}
      subtitle={`${tx(job.title)} · ${formatSlot(job.scheduled_start, lang)}`}
    />
  );

  const first = job.worker.name.split(' ')[0];
  const done = job.stage === 'awaiting_payment' || job.stage === 'paid';
  const footer =
    job.stage === 'on_the_way' || job.stage === 'arrived' ? (
      <StickyFooter gutter={20}>
        <View style={styles.footRow}>
          <View style={styles.flex}>
            <AppText variant="price" tabular>
              {formatPaise(job.fixed_price_paise)}
            </AppText>
            <AppText variant="small">{t('custJob.track.fixedPrice')}</AppText>
          </View>
          <SecondaryButton
            compact
            title={t('custJob.track.reschedule')}
            onPress={() => navigation.navigate('BookingDetail', { id })}
          />
        </View>
      </StickyFooter>
    ) : undefined;

  return (
    <Screen scroll gap={14} header={header} footer={footer} testID="track-screen">
      {view === 'searching' || view === 'arranged' ? (
        <Banner
          tone={view === 'arranged' ? 'success' : 'warning'}
          title={t(`custJob.calloff.${view}Title`, { name: first })}
          message={
            view === 'arranged' && job.call_off?.substitute
              ? t('custJob.calloff.arrangedBody', {
                  name: job.call_off.substitute.worker.name,
                })
              : t('custJob.calloff.searchingBody')
          }
          action={
            <SecondaryButton
              compact
              title={t('custJob.calloff.details')}
              onPress={() =>
                navigation.navigate('JobSubstitute', {
                  id,
                  state: view === 'arranged' ? 'arranged' : 'searching',
                })
              }
              testID="calloff-details"
            />
          }
          testID="calloff-banner"
        />
      ) : null}
      {view === 'skipped' ? (
        <Banner tone="neutral" message={t('custJob.calloff.skipped')} testID="skipped-banner" />
      ) : null}

      {job.stage === 'on_the_way' || job.stage === 'arrived' ? (
        <OnTheWayView job={job} />
      ) : null}
      {job.stage === 'in_progress' ? (
        <InProgressView job={job} now={now} onReviewBill={() => setSheet(true)} />
      ) : null}
      {done ? (
        <Card style={styles.doneCard} testID="job-done-card">
          <AppText variant="sectionTitleS">
            {t(job.stage === 'paid' ? 'custJob.done.paidTitle' : 'custJob.done.title')}
          </AppText>
          <PrimaryButton
            title={t(job.stage === 'paid' ? 'custJob.done.receipt' : 'custJob.done.pay')}
            onPress={() =>
              navigation.navigate(job.stage === 'paid' ? 'JobPaySuccess' : 'JobPay', { id })
            }
            testID="done-cta"
          />
        </Card>
      ) : null}

      <DevControls job={job} onChange={setJob} />

      {job.material_bill?.status === 'pending' ? (
        <MaterialBillSheet
          visible={sheet}
          bill={job.material_bill}
          workerFirstName={first}
          onAnswer={async action => {
            setJob(answerBill(job, action));
            setSheet(false);
          }}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  footRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  doneCard: { gap: 10 },
});
