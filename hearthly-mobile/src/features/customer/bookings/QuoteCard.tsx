import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  AppText,
  Card,
  ChoiceChip,
  DestructiveButton,
  PrimaryButton,
} from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { formatDate, formatPaise } from '@/shared/format';
import { colors } from '@/shared/theme';
import type { Booking } from '@/types';
import { quoteAnswered } from '../data';
import { formatDay } from '../booking/format';
import { slotsFor } from '../booking/pricing';

/** Next days a quote job can start on (from the earliest start the painter gave). */
export function startDays(from: string | null, available: string[]) {
  return available.filter(d => !from || d >= from);
}

/** CUS-QUOTE-03: the quote received card, with Accept and Decline. */
export default function QuoteCard({
  booking,
  onChanged,
}: {
  booking: Booking;
  onChanged: (b: Booking) => void;
}) {
  const { t } = useTranslation();
  const { lang, tx } = useLang();
  const q = booking.quote;
  const [date, setDate] = useState<string | null>(null);
  const [confirmDecline, setConfirmDecline] = useState(false);

  if (!q) {
    return null;
  }
  const options = startDays(
    q.earliest_start_date,
    slotsFor({ mode: 'quote', days: 14 })
      .days.filter(d => d.available)
      .map(d => d.date),
  );

  const act = (kind: 'accept' | 'decline') =>
    onChanged(quoteAnswered(booking, kind === 'accept'));

  return (
    <Card style={styles.card} testID="quote-card">
      <AppText variant="sectionTitleS">{t('booking.quoteCard.title')}</AppText>
      <AppText variant="displayL" tabular testID="quote-price">
        {formatPaise(q.quoted_price_paise ?? 0)}
      </AppText>
      {q.note ? (
        <AppText variant="body" color={colors.textMuted}>
          {tx(q.note)}
        </AppText>
      ) : null}
      {q.valid_until ? (
        <AppText variant="caption" color={colors.textMuted}>
          {t('booking.quoteCard.validUntil', {
            date: formatDate(q.valid_until, lang),
          })}
        </AppText>
      ) : null}
      {q.final_total_preview_paise !== null ? (
        <View style={styles.preview} testID="quote-final">
          <AppText variant="bodySSemibold">
            {t('booking.quoteCard.finalTotal')}
          </AppText>
          <AppText variant="bodySSemibold" tabular>
            {formatPaise(q.final_total_preview_paise)}
          </AppText>
        </View>
      ) : null}
      <AppText variant="small" color={colors.textMuted}>
        {t('booking.quoteCard.credit', {
          fee: formatPaise(q.site_visit_fee_paise),
        })}
      </AppText>

      {booking.can.accept_quote ? (
        <>
          <AppText variant="bodySSemibold">
            {t('booking.quoteCard.startDay')}
          </AppText>
          <View style={styles.chips}>
            {options.slice(0, 7).map(d => (
              <ChoiceChip
                key={d}
                label={formatDay(d, lang)}
                selected={date === d}
                onPress={() => setDate(d)}
                testID={`start-${d}`}
              />
            ))}
          </View>
          <PrimaryButton
            sheet
            title={t('booking.quoteCard.accept')}
            disabled={!date}
            onPress={() => act('accept')}
            testID="quote-accept"
          />
          {confirmDecline ? (
            <DestructiveButton
              title={t('booking.quoteCard.declineSure')}
              onPress={() => act('decline')}
              testID="quote-decline-confirm"
            />
          ) : (
            <DestructiveButton
              title={t('booking.quoteCard.decline')}
              onPress={() => setConfirmDecline(true)}
              testID="quote-decline"
            />
          )}
        </>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  preview: { flexDirection: 'row', justifyContent: 'space-between' },
});
