import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radius } from '@/shared/theme';
import { AppText } from './Text';
import type { Language } from '@/types';

/** Marigold dots over a leaf line, the brand strip on dark hero screens. */
export function BrandStrip() {
  return (
    <View accessibilityElementsHidden style={styles.strip}>
      <View style={styles.stripLine} />
      <View style={styles.dots}>
        {Array.from({ length: 24 }, (_, i) => (
          <View key={i} style={styles.dot} />
        ))}
      </View>
    </View>
  );
}

/**
 * English | हिंदी pill. On dark heroes it is drawn on darkSurface; the labels
 * are fixed (not translated) so a user can always find their language.
 */
export function LanguagePill({
  value,
  onChange,
  dark,
}: {
  value: Language;
  onChange: (l: Language) => void;
  dark?: boolean;
}) {
  const opts: { v: Language; label: string }[] = [
    { v: 'en', label: 'English' },
    { v: 'hi', label: 'हिंदी' },
  ];
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel="Language"
      style={[styles.pill, dark ? styles.pillDark : styles.pillLight]}
    >
      {opts.map(o => {
        const on = o.v === value;
        return (
          <Pressable
            key={o.v}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.v)}
            style={[styles.opt, on && styles.optOn]}
          >
            <AppText
              variant={on ? 'bodySSemibold' : 'bodyS'}
              color={on ? colors.ink : dark ? colors.white : colors.ink}
              style={on ? styles.onLabel : undefined}
            >
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { height: 22, overflow: 'hidden' },
  stripLine: { height: 2, backgroundColor: colors.leaf },
  dots: { flexDirection: 'row', marginTop: 3 },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.marigold,
    marginRight: 10,
  },
  pill: {
    flexDirection: 'row',
    borderRadius: radius.pill,
    padding: 4,
    gap: 4,
    alignSelf: 'flex-end',
  },
  pillDark: { backgroundColor: colors.darkSurface },
  pillLight: { backgroundColor: colors.indigoSoft },
  opt: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optOn: { backgroundColor: colors.white },
  onLabel: { fontFamily: 'Hind-Bold' },
});
