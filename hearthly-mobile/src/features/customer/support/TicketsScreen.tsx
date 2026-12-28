import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Card,
  EmptyState,
  Screen,
  SecondaryButton,
  StatusPill,
  TopBar,
  type PillTone,
} from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { formatDate } from '@/shared/format';
import { colors } from '@/shared/theme';
import type { CustomerStackParamList } from '@/types';
import { TICKETS } from './data';
import type { TicketStatus } from './types';

export const statusTone: Record<TicketStatus, PillTone> = {
  open: 'warning',
  in_progress: 'neutral',
  resolved: 'success',
};

/** CUS-SUP-04: the customer's support requests. */
export default function TicketsScreen({
  navigation,
}: NativeStackScreenProps<CustomerStackParamList, 'Tickets'>) {
  const { t } = useTranslation();
  const { lang } = useLang();
  return (
    <Screen
      scroll
      gap={12}
      testID="tickets-screen"
      header={
        <TopBar
          onBack={() => navigation.goBack()}
          backLabel={t('common.back')}
          title={t('support.tickets.title')}
        />
      }
    >
      {TICKETS.length === 0 ? (
        <EmptyState message={t('support.tickets.empty')} />
      ) : (
        TICKETS.map(tk => (
          <Pressable
            key={tk.id}
            accessibilityRole="button"
            onPress={() => navigation.navigate('TicketDetail', { id: tk.id })}
            testID={`ticket-${tk.id}`}
          >
            <Card style={styles.card}>
              <View style={styles.top}>
                <AppText variant="bodySemibold" style={styles.flex}>
                  {t(`support.report.cat.${tk.category}`)}
                </AppText>
                <StatusPill
                  dense
                  tone={statusTone[tk.status]}
                  label={t(`support.tickets.status.${tk.status}`)}
                />
              </View>
              <AppText variant="caption" color={colors.textMuted}>
                {tk.ref} · {tk.booking_label ?? t('support.tickets.general')} ·{' '}
                {formatDate(tk.created_at, lang)}
              </AppText>
            </Card>
          </Pressable>
        ))
      )}
      <SecondaryButton
        compact
        title={t('support.tickets.new')}
        onPress={() => navigation.navigate('ReportProblem')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: 6 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
