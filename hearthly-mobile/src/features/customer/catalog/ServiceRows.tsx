import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText, StatusPill } from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { formatPaise } from '@/shared/format';
import { colors } from '@/shared/theme';
import type { Service } from '@/types';

/** Name, description and the live price (with the surge pill when on). */
export function ServiceInfo({ service }: { service: Service }) {
  const { t } = useTranslation();
  const { tx } = useLang();
  const price = service.price;
  return (
    <View style={styles.flex}>
      <AppText variant="bodySemibold">{tx(service.name)}</AppText>
      {service.description ? (
        <AppText variant="caption" color={colors.textMuted}>
          {tx(service.description)}
        </AppText>
      ) : null}
      <AppText variant="bodySSemibold" tabular>
        {price
          ? t('catalog.perUnit', {
              price: formatPaise(price.customer_paise),
              unit: t(`catalog.unit.${service.unit}`),
            })
          : t('catalog.quoteOnly')}
      </AppText>
      {price?.surge ? (
        <View style={styles.pill}>
          <StatusPill tone="warning" dense label={tx(price.surge.label)} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  pill: { alignSelf: 'flex-start', marginTop: 2 },
});
