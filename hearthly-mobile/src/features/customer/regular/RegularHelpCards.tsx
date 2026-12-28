import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import {
  AppText,
  Avatar,
  Card,
  EmptyState,
  Icon,
  StatusPill,
} from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { colors } from '@/shared/theme';
import type { CustomerNav } from '@/navigation/types';
import { REGULAR_HELP } from './data';
import { formatClock, formatWindow } from './logic';
import type { RegularHelp } from './types';

/** "Coming today at 7:00 AM", "Rekha has arrived"... */
export function useTodayText() {
  const { t } = useTranslation();
  const { lang } = useLang();
  return (r: RegularHelp) =>
    t(`regular.today.${r.today.state}`, {
      time: formatClock(r.window.start, lang),
      name: r.today.substitute?.name ?? r.worker.name,
    });
}

/** Worker, schedule and today's status; tap to manage. */
export function RegularHelpCard({
  item,
  onPress,
}: {
  item: RegularHelp;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const { lang, tx } = useLang();
  const today = useTodayText();
  const w = formatWindow(item.window, lang);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.worker.name}, ${tx(item.category.name)}`}
      onPress={onPress}
      testID={`regular-${item.id}`}
    >
      <Card style={styles.card}>
        <View style={styles.top}>
          <Avatar name={item.worker.name} size={48} />
          <View style={styles.flex}>
            <AppText variant="bodyLBold">
              {item.worker.name.split(' ')[0]} · {tx(item.category.name)}
            </AppText>
            <AppText variant="caption" color={colors.textMuted}>
              {t('regular.window', {
                days: tx(item.days_label),
                start: w.start,
                end: w.end,
              })}
            </AppText>
          </View>
          <StatusPill
            tone={item.status === 'active' ? 'success' : 'neutral'}
            label={t(`regular.status.${item.status}`)}
          />
        </View>
        <View style={styles.today}>
          <Icon name="time" size={18} color={colors.marigoldText} />
          <AppText variant="captionSemibold" style={styles.flex}>
            {today(item)}
          </AppText>
          <AppText variant="captionSemibold" color={colors.marigoldText}>
            {t('regular.manage')}
          </AppText>
          <Icon name="next" size={16} color={colors.marigoldText} />
        </View>
      </Card>
    </Pressable>
  );
}

/** Home: "Your regular help" (CUS-REG-01). */
export function HomeRegularHelp() {
  const { t } = useTranslation();
  const nav = useNavigation<CustomerNav>();
  const item = REGULAR_HELP.find(r => r.status !== 'ended');
  if (!item) {
    return null;
  }
  return (
    <View style={styles.gap} testID="regular-help">
      <AppText variant="sectionTitleS">{t('regular.cardTitle')}</AppText>
      <RegularHelpCard
        item={item}
        onPress={() => nav.navigate('RegularHelp', { id: item.id })}
      />
    </View>
  );
}

/** Bookings, Regular help tab. */
export function RegularHelpTab() {
  const { t } = useTranslation();
  const nav = useNavigation<CustomerNav>();
  const rows = REGULAR_HELP.filter(r => r.status !== 'ended');
  if (rows.length === 0) {
    return (
      <EmptyState
        icon="bookingsTab"
        message={t('regular.empty')}
        actionLabel={t('regular.emptyAction')}
        onAction={() => nav.navigate('Home')}
      />
    );
  }
  return (
    <View style={styles.gap} testID="regular-tab">
      {rows.map(r => (
        <RegularHelpCard
          key={r.id}
          item={r}
          onPress={() => nav.navigate('RegularHelp', { id: r.id })}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { gap: 10 },
  card: { gap: 12 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  today: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 32,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
