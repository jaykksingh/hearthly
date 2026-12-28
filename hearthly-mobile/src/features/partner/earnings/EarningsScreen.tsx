import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  Card,
  EmptyState,
  Icon,
  IconButton,
  Screen,
  SecondaryButton,
  SegmentedControl,
  SectionTitle,
  Title,
} from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { formatPaise } from '@/shared/format';
import { formatTime } from '@/shared/format/datetime';
import { colors } from '@/shared/theme';
import type { PartnerStackParamList } from '@/types';
import { DEMO_NOW, earnings } from './data';
import type { EarningLine, EarningsSummary } from './types';
import {
  barHeight,
  groupByDay,
  linesInRange,
  totalsFor,
  weekBars,
  type EarnRange,
} from './logic';
import { DayHeading, weekdayShort } from './parts';

type Nav = NativeStackNavigationProp<PartnerStackParamList>;

/** P17: today, 7 days and month earnings with per-job lines (PAR-ERN-01..04). */
export default function EarningsScreen() {
  const { t } = useTranslation();
  const nav = useNavigation<Nav>();
  const [range, setRange] = useState<EarnRange>('today');

  return (
    <Screen scroll gap={16} testID="earnings-screen">
      <View style={styles.head}>
        <Title style={styles.flex}>{t('partnerEarn.earnings.title')}</Title>
        <IconButton
          icon="bell"
          accessibilityLabel={t('partnerEarn.earnings.openNotifications')}
          onPress={() => nav.navigate('Notifications')}
          testID="open-notifications"
        />
      </View>
      <EarningsBody
        data={earnings}
        range={range}
        setRange={setRange}
        onPayouts={() => nav.navigate('Payouts')}
      />
    </Screen>
  );
}

export function EarningsBody({
  data,
  range,
  setRange,
  onPayouts,
}: {
  data: EarningsSummary;
  range: EarnRange;
  setRange: (r: EarnRange) => void;
  onPayouts: () => void;
}) {
  const { t } = useTranslation();
  const { lang, tx } = useLang();
  const now = DEMO_NOW;
  const totals = totalsFor(data.lines, range, now);
  const lines = linesInRange(data.lines, range, now);
  const bars = weekBars(data.lines, now);
  const max = Math.max(...bars.map(b => b.total_paise));
  // TODO(api): POST /partner/eshram-help; for now only local state.
  const [asked, setAsked] = useState(false);
  const requested = asked || data.eshram === 'requested';

  return (
    <>
      <SegmentedControl<EarnRange>
        testID="earn-range"
        value={range}
        onChange={setRange}
        options={[
          { value: 'today', label: t('partnerEarn.earnings.today') },
          { value: 'week', label: t('partnerEarn.earnings.week') },
          { value: 'month', label: t('partnerEarn.earnings.month') },
        ]}
      />

      <View style={styles.hero}>
        <AppText variant="caption" color={colors.onDarkMuted}>
          {t(`partnerEarn.earnings.${range}Hero`, { count: totals.jobs })}
        </AppText>
        <AppText
          variant="displayL"
          color={colors.onDarkMarigold}
          tabular
          testID="earn-total"
        >
          {formatPaise(totals.earnings_paise)}
        </AppText>
        <AppText variant="caption" color={colors.onDarkMuted}>
          {t('partnerEarn.earnings.sameDay')}
        </AppText>
        <View style={styles.upi}>
          <AppText variant="caption" color={colors.white}>
            {data.upi_masked
              ? t('partnerEarn.earnings.upi', { id: data.upi_masked })
              : t('partnerEarn.earnings.noUpi')}
          </AppText>
        </View>
      </View>

      {data.lines.length === 0 ? (
        <EmptyState icon="earnings" message={t('partnerEarn.earnings.empty')} />
      ) : (
        <>
          <SectionTitle>
            {t(
              range === 'today'
                ? 'partnerEarn.earnings.linesToday'
                : range === 'week'
                ? 'partnerEarn.earnings.linesWeek'
                : 'partnerEarn.earnings.linesMonth',
            )}
          </SectionTitle>
          {lines.length === 0 ? (
            <EmptyState
              icon="earnings"
              message={t('partnerEarn.earnings.empty')}
            />
          ) : (
            groupByDay(lines).map(g => (
              <View key={g.day} style={styles.group}>
                {range === 'today' ? null : <DayHeading at={g.at} now={now} />}
                <Card style={styles.list}>
                  {g.lines.map((l, i) => (
                    <LineRow
                      key={l.id}
                      line={l}
                      title={tx(l.title)}
                      last={i === g.lines.length - 1}
                      lang={lang}
                    />
                  ))}
                </Card>
              </View>
            ))
          )}
          {totals.material_paise > 0 ? (
            <AppText
              variant="caption"
              color={colors.textMuted}
              testID="material-total"
            >
              {t('partnerEarn.earnings.materialTotal', {
                amount: formatPaise(totals.material_paise),
              })}
            </AppText>
          ) : null}

          <Card style={styles.chartCard}>
            <View style={styles.between}>
              <AppText variant="bodySemibold">
                {t('partnerEarn.earnings.weekTitle')}
              </AppText>
              <AppText variant="sectionTitleS" tabular>
                {formatPaise(totalsFor(data.lines, 'week', now).earnings_paise)}
              </AppText>
            </View>
            <View
              style={styles.chart}
              accessibilityRole="image"
              accessibilityLabel={t('partnerEarn.earnings.chartLabel')}
            >
              {bars.map(b => (
                <View key={b.day} style={styles.barCol}>
                  <AppText
                    variant="small"
                    color={b.isToday ? colors.ink : colors.textMuted}
                    tabular
                    numberOfLines={1}
                  >
                    {b.total_paise > 0
                      ? formatPaise(b.total_paise)
                      : t('partnerEarn.earnings.dayOff')}
                  </AppText>
                  <View
                    style={[
                      styles.bar,
                      {
                        height: barHeight(b.total_paise, max, 100),
                        backgroundColor: b.isToday
                          ? colors.marigold
                          : colors.onDarkMuted,
                      },
                    ]}
                  />
                </View>
              ))}
            </View>
            <View style={styles.labels}>
              {bars.map(b => (
                <AppText
                  key={b.day}
                  variant="small"
                  align="center"
                  color={b.isToday ? colors.ink : colors.textMuted}
                  style={styles.barCol}
                >
                  {b.isToday
                    ? t('partnerEarn.earnings.todayShort')
                    : weekdayShort(b.weekday, lang)}
                </AppText>
              ))}
            </View>
          </Card>
        </>
      )}

      <SecondaryButton
        title={t('partnerEarn.earnings.payoutsLink')}
        icon="next"
        onPress={onPayouts}
        testID="open-payouts"
      />

      {data.accident_cover_active ? (
        <View style={styles.cover} testID="cover-card">
          <Icon name="verified" size={24} color={colors.leafText} />
          <View style={styles.flex}>
            <AppText variant="caption" color={colors.leafText}>
              <AppText variant="captionSemibold" color={colors.leafText}>
                {t('partnerEarn.earnings.coverTitle')}
              </AppText>{' '}
              {requested ? '' : t('partnerEarn.earnings.coverAsk')}
            </AppText>
          </View>
          {requested ? null : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('partnerEarn.earnings.coverAsk')}
              onPress={() => setAsked(true)}
              style={styles.yes}
              testID="eshram-yes"
            >
              <AppText variant="bodySemibold" color={colors.leafText}>
                {t('partnerEarn.earnings.coverYes')}
              </AppText>
            </Pressable>
          )}
        </View>
      ) : null}
      {requested ? (
        <Banner
          tone="success"
          message={t('partnerEarn.earnings.eshramRequested')}
        />
      ) : null}
    </>
  );
}

function LineRow({
  line,
  title,
  last,
  lang,
}: {
  line: EarningLine;
  title: string;
  last: boolean;
  lang: 'en' | 'hi';
}) {
  const { t } = useTranslation();
  const tone =
    line.status === 'sent'
      ? colors.leafText
      : line.status === 'failed'
      ? colors.roseText
      : colors.marigoldText;
  let status: string;
  if (line.status === 'sent' && line.paid_at) {
    status = t('partnerEarn.earnings.sentAt', {
      time: formatTime(line.paid_at, lang),
    });
  } else if (line.status === 'scheduled' && line.due_by) {
    status = t('partnerEarn.earnings.dueBy', {
      time: formatTime(line.due_by, lang),
    });
  } else {
    status = t('partnerEarn.earnings.failed');
  }
  if (line.material_refund_paise > 0) {
    status += ` · ${t('partnerEarn.earnings.materialApart', {
      amount: formatPaise(line.material_refund_paise),
    })}`;
  }
  return (
    <View
      style={[styles.line, !last && styles.lineDivider]}
      testID={`line-${line.id}`}
    >
      <View style={styles.flex}>
        <AppText variant="bodySSemibold">{title}</AppText>
        <AppText variant="smallSemibold" color={tone}>
          {status}
        </AppText>
      </View>
      <AppText variant="bodyLBold" tabular>
        {formatPaise(line.amount_paise)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  between: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  hero: {
    backgroundColor: colors.ink,
    borderRadius: 14,
    padding: 16,
    gap: 6,
  },
  upi: {
    alignSelf: 'flex-start',
    backgroundColor: colors.darkSurface,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  group: { gap: 6 },
  list: { padding: 0 },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  lineDivider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  chartCard: { gap: 10 },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
    height: 130,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  barCol: { flex: 1, alignItems: 'center', gap: 3 },
  bar: { width: '100%', borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  labels: { flexDirection: 'row', gap: 6 },
  cover: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.leafSoft,
    borderRadius: 12,
    padding: 12,
  },
  yes: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.leaf,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
