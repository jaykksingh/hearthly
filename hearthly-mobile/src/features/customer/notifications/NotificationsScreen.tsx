import { demoFlags } from '@/config/demo';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  EmptyState,
  Eyebrow,
  Icon,
  Screen,
  TopBar,
  type IconName,
  useBarColors,
} from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { formatDate } from '@/shared/format';
import { colors } from '@/shared/theme';
import SettingsRow from '@/features/common/SettingsRow';
import type { CustomerStackParamList } from '@/types';
import { NOTIFICATIONS, NOW_MS } from './data';
import { ago, groupByDay, markAll, markRead, unreadCount } from './logic';
import type { AppNotification, NotificationKind } from './types';

const LOOK: Record<NotificationKind, { icon: IconName; bg: string; fg: string }> = {
  booking: { icon: 'done', bg: colors.leafSoft, fg: colors.leafText },
  regular_help: { icon: 'account', bg: colors.marigoldSoft, fg: colors.marigoldText },
  bill: { icon: 'earnings', bg: colors.indigoSoft, fg: colors.ink },
  payment: { icon: 'earnings', bg: colors.leafSoft, fg: colors.leafText },
  offer: { icon: 'bell', bg: colors.marigoldSoft, fg: colors.marigoldText },
};

/** C32 (CUS-SUP-03): inbox with read / unread and deep links. */
export default function NotificationsScreen({
  navigation,
}: NativeStackScreenProps<CustomerStackParamList, 'Notifications'>) {
  const bar = useBarColors();
  const { t } = useTranslation();
  const { lang, tx } = useLang();
  const [items, setItems] = useState<AppNotification[]>(
    demoFlags.emptyInbox ? [] : NOTIFICATIONS,
  );
  const groups = groupByDay(items, NOW_MS);

  const open = (n: AppNotification) => {
    setItems(list => markRead(list, n.id));
    const l = n.deep_link;
    if (!l) {
      return;
    }
    if (l.type === 'booking') {
      navigation.navigate('BookingDetail', { id: l.id });
    } else if (l.type === 'regular_help') {
      navigation.navigate('RegularHelp', { id: l.id });
    } else {
      navigation.navigate('Packs');
    }
  };

  const when = (n: AppNotification) => {
    const a = ago(n.created_at, NOW_MS);
    if (a.key === 'now') {
      return t('notifications.now');
    }
    if (a.key === 'date') {
      return formatDate(n.created_at, lang);
    }
    return t(`notifications.${a.key}`, { count: a.count });
  };

  const section = (label: string, rows: AppNotification[]) =>
    rows.length ? (
      <View style={styles.section} key={label}>
        <Eyebrow>{label}</Eyebrow>
        {rows.map(n => {
          const look = LOOK[n.kind];
          return (
            <Pressable
              key={n.id}
              accessibilityRole="button"
              accessibilityLabel={`${n.read ? '' : `${t('notifications.unread')}. `}${tx(n.title)}`}
              onPress={() => open(n)}
              style={styles.card}
              testID={`notification-${n.id}`}
            >
              <View style={[styles.icon, { backgroundColor: look.bg }]}>
                <Icon name={look.icon} size={20} color={look.fg} />
              </View>
              <View style={styles.flex}>
                <AppText variant={n.read ? 'bodySemibold' : 'bodyLBold'}>
                  {tx(n.title)}
                </AppText>
                <AppText variant="caption" color={colors.textMuted}>
                  {tx(n.body)}
                </AppText>
                <AppText variant="small" color={colors.textMuted}>
                  {when(n)}
                </AppText>
              </View>
              {!n.read ? <View style={styles.dot} testID={`unread-${n.id}`} /> : null}
            </Pressable>
          );
        })}
      </View>
    ) : null;

  return (
    <Screen
      scroll
      gap={16}
      testID="notifications-screen"
      header={
        <TopBar
          onBack={() => navigation.goBack()}
          backLabel={t('common.back')}
          title={t('notifications.title')}
          right={
            <Pressable
              accessibilityRole="button"
              disabled={unreadCount(items) === 0}
              onPress={() => setItems(markAll)}
              style={styles.markAll}
              testID="mark-all-read"
            >
              <AppText
                variant="captionSemibold"
                color={unreadCount(items) === 0 ? bar.muted : bar.accent}
              >
                {t('notifications.markAll')}
              </AppText>
            </Pressable>
          }
        />
      }
    >
      {items.length === 0 ? (
        <EmptyState icon="bell" message={t('notifications.empty')} />
      ) : (
        <>
          {section(t('notifications.today'), groups.today)}
          {section(t('notifications.earlier'), groups.earlier)}
        </>
      )}
      <SettingsRow
        icon="bell"
        label={t('notifications.settingsRow')}
        onPress={() => navigation.navigate('NotificationSettings')}
        testID="notification-settings-row"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { gap: 10 },
  markAll: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  card: {
    flexDirection: 'row',
    gap: 12,
    padding: 14,
    paddingHorizontal: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.marigold,
    marginTop: 6,
  },
});
