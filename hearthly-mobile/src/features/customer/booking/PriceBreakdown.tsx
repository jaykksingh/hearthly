import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText, StatusPill } from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { formatPaise } from '@/shared/format';
import { colors } from '@/shared/theme';
import type { BookingPrice } from '@/types';
import { priceView } from './logic';

/** The frozen price snapshot, line by line (C10, C25). */
export default function PriceBreakdown({
  price,
  quotePending,
}: {
  price: BookingPrice;
  /** A quote request has no total yet. */
  quotePending?: boolean;
}) {
  const { t } = useTranslation();
  const { tx } = useLang();
  const v = priceView(price);
  return (
    <View style={styles.wrap} testID="price-breakdown">
      {v.lines.map(l => (
        <View key={l.key} style={styles.row}>
          <AppText variant="body" style={styles.flex}>
            {l.qty > 1 ? `${tx(l.name)} × ${l.qty}` : tx(l.name)}
          </AppText>
          <AppText variant="bodySemibold" tabular>
            {l.included
              ? t('booking.price.included')
              : formatPaise(l.amountPaise)}
          </AppText>
        </View>
      ))}
      {v.surge ? (
        <View style={styles.row}>
          <StatusPill tone="warning" dense label={tx(v.surge.label)} />
          <AppText variant="small" color={colors.textMuted}>
            {t('booking.price.surgeIncluded')}
          </AppText>
        </View>
      ) : null}
      {v.visitFeePaise > 0 ? (
        <View style={styles.row}>
          <AppText variant="body" style={styles.flex}>
            {t('booking.price.siteVisit')}
          </AppText>
          <AppText variant="bodySemibold" tabular>
            {formatPaise(v.visitFeePaise)}
          </AppText>
        </View>
      ) : null}
      {v.visitCreditPaise > 0 ? (
        <View style={styles.row}>
          <AppText variant="body" style={styles.flex} color={colors.leafText}>
            {t('booking.price.siteVisitCredit')}
          </AppText>
          <AppText variant="bodySemibold" tabular color={colors.leafText}>
            {`− ${formatPaise(v.visitCreditPaise)}`}
          </AppText>
        </View>
      ) : null}
      {!quotePending ? (
        <View style={styles.row}>
          <AppText variant="body" style={styles.flex}>
            {t('booking.price.fee')}
          </AppText>
          <AppText variant="bodySemibold" tabular>
            {formatPaise(v.feePaise)}
          </AppText>
        </View>
      ) : null}
      <View style={[styles.row, styles.total]}>
        <AppText variant="sectionTitleS" style={styles.flex}>
          {t('booking.price.total')}
        </AppText>
        {v.totalPaise === null ? (
          <AppText variant="bodySemibold" color={colors.textMuted}>
            {t('booking.price.onQuote')}
          </AppText>
        ) : (
          <AppText variant="price" tabular testID="price-total">
            {formatPaise(v.totalPaise)}
          </AppText>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  total: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
    marginTop: 4,
  },
});
