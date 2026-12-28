import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import {
  AppText,
  Card,
  EmptyState,
  OfflineState,
  Screen,
  SegmentedControl,
  StatusPill,
  TopBar,
} from '@/shared/components';
import { demoFlags } from '@/config/demo';
import { useLang } from '@/shared/hooks/useLang';
import { formatPaise } from '@/shared/format';
import { colors } from '@/shared/theme';
import type { BookingSummary, BookingTab } from '@/types';
import { bookingsForTab } from '../data';
import type { CustomerNav } from '@/navigation/types';
import { RegularHelpTab } from '../regular/RegularHelpCards';
import { formatSlot } from '../booking/format';
import { statusTone } from '../booking/logic';

/** C24 (CUS-BKGS-01): Upcoming, Regular help and Past. */
export default function BookingsScreen() {
  const { t } = useTranslation();
  const nav = useNavigation<CustomerNav>();
  const [tab, setTab] = useState<BookingTab>('upcoming');
  const items = bookingsForTab(tab);

  let body: React.ReactNode;
  if (demoFlags.offline) {
    body = <OfflineState onRetry={() => {}} />;
  } else if (items.length === 0) {
    body = (
      <EmptyState
        icon="bookingsTab"
        message={t(`booking.list.empty.${tab}`)}
        actionLabel={tab === 'upcoming' ? t('booking.list.browse') : undefined}
        onAction={tab === 'upcoming' ? () => nav.navigate('Home') : undefined}
      />
    );
  } else {
    body = items.map(b => (
      <BookingRow
        key={b.id}
        booking={b}
        onPress={() => nav.navigate('BookingDetail', { id: b.id })}
      />
    ));
  }

  return (
    <Screen
      scroll
      gap={14}
      header={<TopBar title={t('tabs.bookings')} gutter={20} />}
    >
      <SegmentedControl<BookingTab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'upcoming', label: t('booking.list.upcoming') },
          { value: 'regular', label: t('booking.list.regular') },
          { value: 'past', label: t('booking.list.past') },
        ]}
      />
      {tab === 'regular' ? <RegularHelpTab /> : body}
    </Screen>
  );
}

function BookingRow({
  booking: b,
  onPress,
}: {
  booking: BookingSummary;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const { lang, tx } = useLang();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tx(b.title)}
      onPress={onPress}
      testID={`booking-${b.id}`}
    >
      <Card style={styles.card}>
        <View style={styles.top}>
          <AppText variant="bodySemibold" style={styles.flex}>
            {tx(b.title)}
          </AppText>
          <StatusPill
            dense
            tone={statusTone(b.status)}
            label={tx(b.status_label)}
          />
        </View>
        <AppText variant="caption" color={colors.textMuted}>
          {b.schedule
            ? formatSlot(b.schedule.start, lang)
            : t('booking.list.noSchedule')}
        </AppText>
        <View style={styles.top}>
          <AppText
            variant="caption"
            color={colors.textMuted}
            style={styles.flex}
          >
            {b.worker ? b.worker.name : b.ref}
          </AppText>
          {b.total_paise !== null ? (
            <AppText variant="bodySSemibold" tabular>
              {formatPaise(b.total_paise)}
            </AppText>
          ) : null}
        </View>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: 6 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
