import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Avatar,
  Banner,
  Card,
  Icon,
  Screen,
  StatusPill,
  TopBar,
  type IconName,
} from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { formatDate, formatPaise } from '@/shared/format';
import { colors, radius } from '@/shared/theme';
import type { CustomerStackParamList } from '@/types';
import {
  findRegular,
  SKIPPED_DAYS,
  START_DATE,
  SUBSTITUTE_DAYS,
  TODAY,
} from './data';
import {
  buildCalendar,
  cellTone,
  formatWindow,
  monthGrid,
  monthLabel,
  monthSummary,
  shiftMonth,
  type CellTone,
} from './logic';
import { useTodayText } from './RegularHelpCards';
import type { CalendarDay } from './types';

const TONE: Record<CellTone, { bg: string; fg: string; border?: string }> = {
  leaf: { bg: colors.leafSoft, fg: colors.leafText },
  marigold: { bg: colors.marigoldSoft, fg: colors.marigoldText, border: colors.marigold },
  muted: { bg: colors.indigoSoft, fg: colors.textMuted },
  upcoming: { bg: colors.surface, fg: colors.ink, border: colors.border },
  none: { bg: 'transparent', fg: colors.textMuted },
};

/** C34 (CUS-REG-01): schedule, calendar, this month and the manage actions. */
export default function RegularHelpScreen({
  navigation,
  route,
}: NativeStackScreenProps<CustomerStackParamList, 'RegularHelp'>) {
  const { t } = useTranslation();
  const { lang, tx } = useLang();
  const item = findRegular(route.params.id);
  const todayText = useTodayText();
  const [month, setMonth] = useState(TODAY.slice(0, 7));
  const days = useMemo(
    () =>
      buildCalendar(
        month,
        { start: START_DATE, skips: SKIPPED_DAYS, substitutes: SUBSTITUTE_DAYS },
        TODAY,
      ),
    [month],
  );
  const grid = monthGrid(month, days);
  const sum = monthSummary(days, TODAY, item.rate_per_visit_paise);
  const w = formatWindow(item.window, lang);
  const first = item.worker.name.split(' ')[0];
  const go = (kind: 'skip' | 'pause' | 'time' | 'worker' | 'end') =>
    navigation.navigate('RegularAction', { id: item.id, kind });
  const m = item.mandate;

  return (
    <Screen
      scroll
      gap={16}
      testID="regular-screen"
      header={
        <TopBar
          onBack={() => navigation.goBack()}
          backLabel={t('common.back')}
          title={t('regular.title')}
        />
      }
    >
      {route.params.notice ? (
        <Banner tone="success" message={route.params.notice} testID="regular-notice" />
      ) : null}

      <Card style={styles.who}>
        <Avatar name={item.worker.name} size={48} />
        <View style={styles.flex}>
          <AppText variant="bodyLBold">
            {first} · {tx(item.category.name)}
          </AppText>
          <AppText variant="caption" color={colors.textMuted}>
            {t('regular.window', { days: tx(item.days_label), start: w.start, end: w.end })}
          </AppText>
        </View>
        <StatusPill
          tone={item.status === 'active' ? 'success' : 'neutral'}
          label={t(`regular.status.${item.status}`)}
        />
      </Card>
      <Banner tone="neutral" icon="time" message={todayText(item)} testID="regular-today" />

      <Card style={styles.cal}>
        <View style={styles.calHead}>
          <AppText variant="sectionTitleS">{monthLabel(month, lang)}</AppText>
          <View style={styles.row}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('regular.calendar.prev')}
              onPress={() => setMonth(shiftMonth(month, -1))}
              style={styles.nav}
              testID="month-prev"
            >
              <Icon name="back" size={20} color={colors.textMuted} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('regular.calendar.next')}
              onPress={() => setMonth(shiftMonth(month, 1))}
              style={styles.nav}
              testID="month-next"
            >
              <Icon name="next" size={20} color={colors.textMuted} />
            </Pressable>
          </View>
        </View>
        <View style={styles.week}>
          {t('regular.calendar.weekdays')
            .split(',')
            .map((d, i) => (
              <AppText
                key={i}
                variant="smallSemibold"
                color={colors.textMuted}
                align="center"
                style={styles.cell}
              >
                {d}
              </AppText>
            ))}
        </View>
        <View style={styles.week} testID="calendar-grid">
          {grid.map((d, i) => (
            <Cell key={d?.date ?? `b${i}`} day={d} />
          ))}
        </View>
        <View style={styles.legend}>
          <Legend tone="leaf" label={t('regular.calendar.present')} />
          <Legend
            tone="marigold"
            label={t('regular.calendar.substitute', { name: 'Rekha' })}
          />
          <Legend tone="muted" label={t('regular.calendar.skipped')} />
          <Legend tone="today" label={t('regular.calendar.today')} />
        </View>
      </Card>

      <View style={styles.summary}>
        <AppText variant="eyebrow" color={colors.onDarkMarigold}>
          {t('regular.month.title')}
        </AppText>
        <View style={styles.sumRow}>
          <View>
            <AppText variant="displayL" color={colors.white}>
              {sum.visits}
            </AppText>
            <AppText variant="caption" color={colors.onDarkMuted}>
              {t('regular.month.visits')}
            </AppText>
          </View>
          <View style={styles.right}>
            <AppText variant="displayL" color={colors.white}>
              {formatPaise(sum.amount_paise)}
            </AppText>
            <AppText variant="caption" color={colors.onDarkMuted}>
              {t('regular.month.soFar')}
            </AppText>
          </View>
        </View>
      </View>

      <Card style={styles.list}>
        <ActionRow icon="bookingsTab" label={t('regular.actions.skip')} onPress={() => go('skip')} id="skip" />
        <ActionRow
          icon="time"
          label={t('regular.actions.pause')}
          note={t('regular.actions.pauseNote')}
          onPress={() => go('pause')}
          id="pause"
        />
        <ActionRow icon="time" label={t('regular.actions.time')} onPress={() => go('time')} id="time" />
        <ActionRow icon="swap" label={t('regular.actions.worker')} onPress={() => go('worker')} id="worker" />
        <ActionRow
          icon="earnings"
          label={t('regular.actions.mandate')}
          note={
            m.next_debit_on
              ? t('regular.actions.mandateNote', {
                  cap: formatPaise(m.cap_paise),
                  date: formatDate(`${m.next_debit_on}T12:00:00+05:30`, lang),
                })
              : t('regular.actions.mandateNoDebit', { cap: formatPaise(m.cap_paise) })
          }
          pill={t(`regular.mandate.status.${m.status}`)}
          onPress={() => navigation.navigate('Mandate', { id: item.id })}
          id="mandate"
        />
        <ActionRow
          icon="close"
          label={t('regular.actions.end')}
          danger
          last
          onPress={() => go('end')}
          id="end"
        />
      </Card>

      <AppText variant="small" color={colors.textMuted} align="center">
        {t('regular.guarantee', { name: first })}
      </AppText>
    </Screen>
  );
}

function Cell({ day }: { day: CalendarDay | null }) {
  if (!day) {
    return <View style={styles.cell} />;
  }
  const tone = TONE[cellTone(day.status)];
  const n = Number(day.date.slice(8));
  return (
    <View style={styles.cell}>
      <View
        style={[
          styles.day,
          { backgroundColor: day.is_today ? colors.ink : tone.bg },
          !day.is_today && tone.border ? styles.bordered : null,
          !day.is_today && tone.border ? { borderColor: tone.border } : null,
        ]}
        accessibilityLabel={`${n}, ${day.status}`}
      >
        <AppText
          variant="bodySSemibold"
          color={day.is_today ? colors.white : tone.fg}
        >
          {n}
        </AppText>
      </View>
    </View>
  );
}

function Legend({
  tone,
  label,
}: {
  tone: 'leaf' | 'marigold' | 'muted' | 'today';
  label: string;
}) {
  const fill =
    tone === 'today' ? { bg: colors.ink, b: colors.ink } : { bg: TONE[tone].bg, b: TONE[tone].border ?? colors.leaf };
  return (
    <View style={styles.legendItem}>
      <View style={[styles.swatch, { backgroundColor: fill.bg, borderColor: fill.b }]} />
      <AppText variant="small" color={colors.textMuted}>
        {label}
      </AppText>
    </View>
  );
}

function ActionRow({
  icon,
  label,
  note,
  pill,
  danger,
  last,
  onPress,
  id,
}: {
  icon: IconName;
  label: string;
  note?: string;
  pill?: string;
  danger?: boolean;
  last?: boolean;
  onPress: () => void;
  id: string;
}) {
  const color = danger ? colors.roseText : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.action, !last && styles.divider]}
      testID={`action-${id}`}
    >
      <Icon name={icon} size={22} color={color} />
      <View style={styles.flex}>
        <AppText variant="bodySemibold" color={color}>
          {label}
        </AppText>
        {note ? (
          <AppText variant="small" color={colors.textMuted}>
            {note}
          </AppText>
        ) : null}
      </View>
      {pill ? <StatusPill dense tone="success" label={pill} /> : null}
      <Icon name="next" size={18} color={danger ? colors.roseText : colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row' },
  right: { alignItems: 'flex-end' },
  who: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cal: { gap: 12 },
  calHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  nav: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, padding: 3, alignItems: 'center' },
  day: {
    width: '100%',
    height: 38,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bordered: { borderWidth: 1 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 12, height: 12, borderRadius: 3, borderWidth: 1 },
  summary: {
    backgroundColor: colors.ink,
    borderRadius: radius.card,
    padding: 16,
    gap: 10,
  },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  list: { padding: 0 },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.border },
});
