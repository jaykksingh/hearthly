import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText, StatusPill } from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { formatPaise } from '@/shared/format';
import { colors } from '@/shared/theme';
import type { Pack } from '@/types';
import { formatDay } from '../booking/format';
import { packPrice, packSlotView } from '../booking/logic';

/** The price people will pay: surge included (CUS-FEST-03). */
export function PackPrice({ pack }: { pack: Pack }) {
  const { tx } = useLang();
  const p = packPrice(pack);
  return (
    <View style={styles.price}>
      <AppText variant="price" tabular testID={`pack-price-${pack.slug}`}>
        {formatPaise(p.paise)}
      </AppText>
      {p.surged ? (
        <>
          <AppText
            variant="caption"
            color={colors.textMuted}
            tabular
            style={styles.strike}
          >
            {formatPaise(p.basePaise)}
          </AppText>
          {pack.surge ? (
            <StatusPill tone="warning" dense label={tx(pack.surge.label)} />
          ) : null}
        </>
      ) : pack.mrp_paise ? (
        <AppText
          variant="caption"
          color={colors.textMuted}
          tabular
          style={styles.strike}
        >
          {formatPaise(pack.mrp_paise)}
        </AppText>
      ) : null}
    </View>
  );
}

/** Open days; sold-out days are shown but cannot be picked. */
export function PackSlots({
  pack,
  selected,
  onSelect,
}: {
  pack: Pack;
  selected?: string | null;
  onSelect?: (date: string) => void;
}) {
  const { t } = useTranslation();
  const { lang } = useLang();
  if (pack.slots.length === 0) {
    return (
      <AppText variant="caption" color={colors.textMuted}>
        {t('packs.noSlots')}
      </AppText>
    );
  }
  return (
    <View style={styles.slots}>
      {pack.slots.map(s => {
        const v = packSlotView(s);
        const on = selected === s.date;
        return (
          <Pressable
            key={s.date}
            testID={`slot-${s.date}`}
            accessibilityRole="radio"
            accessibilityState={{ selected: on, disabled: v.disabled }}
            disabled={v.disabled || !onSelect}
            onPress={() => onSelect?.(s.date)}
            style={[
              styles.slot,
              v.disabled && styles.slotFull,
              on && styles.slotOn,
            ]}
          >
            <AppText
              variant="smallSemibold"
              color={
                v.disabled
                  ? colors.chipUnavailableText
                  : on
                  ? colors.white
                  : colors.ink
              }
            >
              {formatDay(s.date, lang)}
            </AppText>
            <AppText
              variant="small"
              color={
                v.disabled
                  ? colors.chipUnavailableText
                  : on
                  ? colors.white
                  : colors.leafText
              }
            >
              {v.disabled
                ? t('packs.full')
                : t('packs.left', { count: v.remaining })}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  price: { alignItems: 'flex-end', gap: 2 },
  strike: { textDecorationLine: 'line-through' },
  slots: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slot: {
    minWidth: 96,
    minHeight: 44,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  slotFull: { backgroundColor: colors.bg },
  slotOn: { backgroundColor: colors.ink, borderColor: colors.ink },
});
