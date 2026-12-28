import { demoFlags } from '@/config/demo';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  AppText,
  EmptyState,
  Screen,
  Title,
  TopBar,
} from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { formatDate, formatTime } from '@/shared/format/datetime';
import { colors } from '@/shared/theme';
import type { PartnerStackParamList } from '@/types';
import { DEMO_NOW } from '../earnings/data';
import { notifications as seed } from './data';
import {
  destinationFor,
  markRead,
  unreadCount,
  whenLabel,
  type Destination,
} from './logic';
import type { PartnerNotification } from './types';

type Nav = NativeStackNavigationProp<PartnerStackParamList>;

/** P25: notifications inbox with unread dots and deep links (PAR-SUP-03). */
export default function NotificationsScreen() {
  const nav = useNavigation<Nav>();
  const go = (d: Destination) =>
    // Route names and params come from `destinationFor`, which mirrors the stack.
    (nav.navigate as (r: string, p?: object) => void)(d.route, d.params);
  return (
    <NotificationsView initial={seed} onOpen={go} onBack={() => nav.goBack()} />
  );
}

export function NotificationsView({
  initial,
  onOpen,
  onBack,
}: {
  initial: PartnerNotification[];
  onOpen: (d: Destination) => void;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const { lang, tx } = useLang();
  const [items, setItems] = useState(demoFlags.emptyInbox ? [] : initial);
  const unread = unreadCount(items);

  const label = (at: string) => {
    const w = whenLabel(at, DEMO_NOW);
    return w.kind === 'now'
      ? t('partnerEarn.notifications.now')
      : w.kind === 'time'
      ? formatTime(w.at, lang)
      : w.kind === 'yesterday'
      ? t('partnerEarn.notifications.yesterday')
      : formatDate(w.at, lang).split(',')[0];
  };

  return (
    <Screen
      scroll
      gap={10}
      testID="notifications-screen"
      header={
        <TopBar
          onBack={onBack}
          backLabel={t('common.back')}
          right={
            unread > 0 ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setItems(markRead(items))}
                style={styles.markAll}
                testID="mark-all-read"
              >
                <AppText variant="bodySSemibold" color={colors.leafText}>
                  {t('partnerEarn.notifications.markAll')}
                </AppText>
              </Pressable>
            ) : null
          }
        />
      }
    >
      <Title>{t('partnerEarn.notifications.title')}</Title>
      {items.length === 0 ? (
        <EmptyState
          icon="bell"
          message={t('partnerEarn.notifications.empty')}
        />
      ) : (
        items.map(n => (
          <Pressable
            key={n.id}
            accessibilityRole="button"
            onPress={() => {
              setItems(markRead(items, n.id));
              onOpen(destinationFor(n.link));
            }}
            style={styles.item}
            testID={`notification-${n.id}`}
          >
            <View
              style={[styles.dot, !n.read && styles.dotOn]}
              accessible={!n.read}
              accessibilityLabel={t('partnerEarn.notifications.unread')}
              testID={n.read ? undefined : `unread-${n.id}`}
            />
            <View style={styles.flex}>
              <View style={styles.between}>
                <AppText
                  variant={n.read ? 'bodyL' : 'bodyLBold'}
                  style={styles.flex}
                >
                  {tx(n.title)}
                </AppText>
                <AppText variant="small" color={colors.textMuted}>
                  {label(n.at)}
                </AppText>
              </View>
              <AppText variant="bodyS" color={colors.textMuted}>
                {tx(n.body)}
              </AppText>
            </View>
          </Pressable>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  between: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  markAll: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  item: {
    minHeight: 64,
    flexDirection: 'row',
    gap: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 14,
  },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 7 },
  dotOn: { backgroundColor: colors.rose },
});
