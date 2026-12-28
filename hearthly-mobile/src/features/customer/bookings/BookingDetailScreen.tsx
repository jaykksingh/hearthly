import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  Card,
  DestructiveButton,
  OfflineState,
  Screen,
  SecondaryButton,
  StatusPill,
  TopBar,
  WorkerCard,
} from '@/shared/components';
import { demoFlags } from '@/config/demo';
import { useLang } from '@/shared/hooks/useLang';
import { formatPaise } from '@/shared/format';
import { colors } from '@/shared/theme';
import type { Booking, CustomerStackParamList } from '@/types';
import { getBooking } from '../data';
import { formatDay, formatSlot } from '../booking/format';
import { statusTone } from '../booking/logic';
import PriceBreakdown from '../booking/PriceBreakdown';
import PushPromptSheet from '../booking/PushPromptSheet';
import CancelSheet from './CancelSheet';
import QuoteCard from './QuoteCard';
import TrackEntryCard from '../job/TrackEntryCard';

export const bookingAddressLine = (a: Booking['address']) =>
  [
    a.society_name,
    a.tower ? `${a.tower}-${a.flat_no ?? ''}` : a.flat_no,
    a.house_no,
    a.area,
  ]
    .filter(Boolean)
    .join(', ');

/** C25 (CUS-BKGS-02): one booking, live status, worker, gate code, price. */
export default function BookingDetailScreen({
  navigation,
  route,
}: NativeStackScreenProps<CustomerStackParamList, 'BookingDetail'>) {
  const { t } = useTranslation();
  const { lang, tx } = useLang();
  const { id, justBooked } = route.params;
  // Local copy of the static booking; cancel and quote actions update it.
  const [b, setB] = useState(() => getBooking(id));
  const [cancel, setCancel] = useState(false);

  const back = () =>
    navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Tabs');
  const header = (
    <TopBar
      gutter={20}
      onBack={back}
      backLabel={t('common.back')}
      title={t('booking.detail.title')}
      subtitle={b.ref}
    />
  );

  if (demoFlags.offline) {
    return (
      <Screen header={header}>
        <OfflineState onRetry={() => {}} />
      </Screen>
    );
  }

  const gate = b.gate;
  const crew = b.crew_progress;
  return (
    <Screen scroll gap={14} header={header}>
      <View style={styles.titleRow}>
        <AppText variant="sectionTitle" style={styles.flex}>
          {tx(b.title)}
        </AppText>
        <StatusPill
          tone={statusTone(b.status)}
          label={tx(b.status_label)}
          testID="status-pill"
        />
      </View>

      {b.matching && b.status !== 'unfilled' ? (
        <Card style={styles.block} testID="matching-card">
          <AppText variant="bodySemibold">
            {t(
              b.status === 'substitute_pending'
                ? 'booking.searching.substitute'
                : 'booking.searching.heading',
            )}
          </AppText>
          <SecondaryButton
            compact
            title={t('booking.detail.watch')}
            onPress={() => navigation.navigate('Searching', { id })}
          />
        </Card>
      ) : null}
      {b.status === 'unfilled' ? (
        <Banner
          tone="warning"
          title={t('booking.noWorker.heading')}
          message={t('booking.noWorker.body')}
          action={
            <SecondaryButton
              compact
              title={t('booking.detail.options')}
              onPress={() => navigation.navigate('NoWorker', { id })}
            />
          }
        />
      ) : null}

      {b.quote?.status === 'quoted' ? (
        <QuoteCard
          booking={b}
          onChanged={next => {
            setB(next);
            if (next.status === 'finding_worker') {
              navigation.replace('Searching', { id });
            }
          }}
        />
      ) : null}
      {b.quote && b.status === 'quote_pending' ? (
        <Banner
          tone="info"
          title={t('booking.quote.waitingTitle')}
          message={t('booking.quote.waiting', {
            fee: formatPaise(b.quote.site_visit_fee_paise),
          })}
          testID="quote-waiting"
        />
      ) : null}

      {b.assignments.map(a => (
        <WorkerCard
          key={a.id}
          name={a.worker.name}
          meta={[
            t(`booking.trade.${a.worker.trade}`, {
              defaultValue: a.worker.trade,
            }),
            a.worker.rating ? `★ ${a.worker.rating.toFixed(1)}` : null,
          ]
            .filter(Boolean)
            .join(' · ')}
          status={{
            label: a.is_substitute
              ? t('booking.detail.substitute')
              : t('booking.detail.assigned'),
            tone: 'success',
          }}
        />
      ))}
      <TrackEntryCard
        status={b.status}
        hasWorker={b.assignments.length > 0}
        onOpen={() => navigation.navigate('JobTrack', { id })}
      />
      {crew ? (
        <Card style={styles.block}>
          {crew.map(c => (
            <View key={c.trade} style={styles.line}>
              <AppText variant="body" style={styles.flex}>
                {tx(c.label)}
              </AppText>
              <AppText variant="bodySemibold" tabular>
                {t('booking.detail.crewFound', {
                  filled: c.filled,
                  needed: c.needed,
                })}
              </AppText>
            </View>
          ))}
        </Card>
      ) : null}

      {gate.code ? (
        <Card style={styles.gate} testID="gate-card">
          <AppText variant="bodySSemibold">
            {t('booking.detail.gateCode')}
          </AppText>
          <AppText variant="displayL" tabular testID="gate-code">
            {gate.code}
          </AppText>
          <AppText variant="caption" color={colors.textMuted}>
            {tx(gate.note)}
          </AppText>
        </Card>
      ) : b.status !== 'canceled' ? (
        <Banner tone="info" icon="lock" message={tx(gate.note)} />
      ) : null}

      <Card style={styles.block}>
        {b.schedule ? (
          <Info label={t('booking.review.when')}>
            {b.schedule.asap
              ? `${t('booking.review.asap')} · ${formatSlot(
                  b.schedule.start,
                  lang,
                )}`
              : formatSlot(b.schedule.start, lang)}
          </Info>
        ) : b.quote ? (
          <Info label={t('booking.quote.visitDays')}>
            {b.quote.preferred_visit_days
              .map(d => formatDay(d, lang))
              .join(', ')}
          </Info>
        ) : null}
        <Info label={t('booking.review.address')}>
          {bookingAddressLine(b.address)}
        </Info>
        {b.material_choice ? (
          <Info label={t('booking.material.title')}>
            {t(`booking.material.short.${b.material_choice}`)}
          </Info>
        ) : null}
        {b.notes ? (
          <Info label={t('booking.summary.notes')}>{b.notes}</Info>
        ) : null}
        {b.media.length > 0 ? (
          <Info label={t('booking.detail.media')}>
            {t('booking.detail.mediaCount', { count: b.media.length })}
          </Info>
        ) : null}
      </Card>

      <Card style={styles.block}>
        <AppText variant="sectionTitleS">{t('booking.review.price')}</AppText>
        <PriceBreakdown
          price={b.price}
          quotePending={b.price.total_paise === null}
        />
        <AppText variant="caption" color={colors.textMuted}>
          {t('booking.review.payAfter')}
        </AppText>
      </Card>

      {b.cancellation ? (
        <Banner
          tone={b.cancellation.fee_paise > 0 ? 'warning' : 'neutral'}
          title={t('booking.detail.canceledTitle')}
          message={
            b.cancellation.fee_paise > 0
              ? t('booking.detail.canceledFee', {
                  fee: formatPaise(b.cancellation.fee_paise),
                })
              : t('booking.detail.canceledFree')
          }
          testID="cancellation"
        />
      ) : null}

      {b.rework_guarantee.state !== 'n/a' ? (
        <Banner
          tone={b.rework_guarantee.state === 'active' ? 'success' : 'neutral'}
          message={t(`booking.detail.rework.${b.rework_guarantee.state}`)}
          testID="rework"
        />
      ) : null}

      {b.timeline.length > 0 ? (
        <Card style={styles.block}>
          <AppText variant="sectionTitleS">
            {t('booking.detail.timeline')}
          </AppText>
          {b.timeline.map((e, i) => (
            <View key={`${e.status}-${i}`} style={styles.line}>
              <AppText variant="body" style={styles.flex}>
                {tx(e.label)}
              </AppText>
              <AppText variant="caption" color={colors.textMuted} tabular>
                {formatSlot(e.at, lang)}
              </AppText>
            </View>
          ))}
        </Card>
      ) : null}

      {b.can.reschedule && b.mode !== 'quote' ? (
        <SecondaryButton
          title={t('booking.detail.reschedule')}
          onPress={() => navigation.navigate('PickTime', { rescheduleId: id })}
          testID="detail-reschedule"
        />
      ) : null}
      {b.assignments.length > 0 && b.status !== 'canceled' ? (
        <SecondaryButton
          title={t('support.report.title')}
          onPress={() => navigation.navigate('ReportProblem', { bookingId: id })}
          testID="detail-report"
        />
      ) : null}
      {b.can.cancel ? (
        <DestructiveButton
          title={t('booking.detail.cancel')}
          onPress={() => setCancel(true)}
          testID="detail-cancel"
        />
      ) : null}

      <CancelSheet
        booking={b}
        visible={cancel}
        onClose={() => setCancel(false)}
        onCanceled={next => {
          setCancel(false);
          setB(next);
        }}
      />
      <PushPromptSheet when={!!justBooked} />
    </Screen>
  );
}

function Info({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.info}>
      <AppText variant="small" color={colors.textMuted}>
        {label}
      </AppText>
      <AppText variant="body">{children}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  block: { gap: 10 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  info: { gap: 2 },
  gate: { gap: 4, alignItems: 'flex-start' },
});
