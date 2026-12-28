import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, elevation, radius, size } from '@/shared/theme';
import { AppText } from './Text';
import { Icon, iconSize } from './Icon';

type ChipBase = {
  label: string;
  selected?: boolean;
  onPress: () => void;
  testID?: string;
};

/** Single select. 44 high pill; on = ink fill, white 600 label. */
export function ChoiceChip({
  label,
  selected,
  onPress,
  unavailable,
  testID,
}: ChipBase & { unavailable?: boolean }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityState={{ selected: !!selected, disabled: unavailable }}
      accessible={!unavailable}
      focusable={!unavailable}
      disabled={unavailable}
      onPress={onPress}
      style={[
        styles.choice,
        selected && styles.choiceOn,
        unavailable && styles.choiceOff,
      ]}
    >
      <AppText
        variant={selected ? 'bodySemibold' : 'body'}
        color={
          unavailable
            ? colors.chipUnavailableText
            : selected
            ? colors.white
            : colors.ink
        }
        style={unavailable ? styles.struck : undefined}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

/** Multi select. 40 high pill; on = leafSoft, leaf border, check icon. */
export function FilterChip({ label, selected, onPress, testID }: ChipBase) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: !!selected }}
      onPress={onPress}
      style={[styles.filter, selected && styles.filterOn]}
    >
      {selected ? (
        <Icon name="done" size={iconSize.pillLarge} color={colors.leafText} />
      ) : null}
      <AppText
        variant={selected ? 'bodySemibold' : 'body'}
        color={selected ? colors.leafText : colors.ink}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

type SegOption<T extends string> = { value: T; label: string };

/** Track indigoSoft, segments 40 high (44 on sign-up). */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  signup,
  testID,
}: {
  options: SegOption<T>[];
  value: T;
  onChange: (v: T) => void;
  signup?: boolean;
  testID?: string;
}) {
  return (
    <View testID={testID} style={styles.track} accessibilityRole="tablist">
      {options.map(o => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[
              styles.segment,
              { minHeight: signup ? size.segmentSignup : size.segment },
              on && styles.segmentOn,
            ]}
          >
            <AppText
              variant={on ? 'bodySemibold' : 'body'}
              color={on ? colors.ink : colors.textMuted}
              align="center"
              numberOfLines={2}
            >
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Radio / checkbox card. Selected: 2px ink border (partner: leaf accent). */
export function RadioCard({
  title,
  helper,
  selected,
  onPress,
  checkbox,
  partner,
  testID,
}: {
  title: string;
  helper?: string;
  selected?: boolean;
  onPress: () => void;
  checkbox?: boolean;
  partner?: boolean;
  testID?: string;
}) {
  const accent = partner ? colors.leaf : colors.ink;
  return (
    <Pressable
      testID={testID}
      accessibilityRole={checkbox ? 'checkbox' : 'radio'}
      accessibilityState={
        checkbox ? { checked: !!selected } : { selected: !!selected }
      }
      onPress={onPress}
      style={[
        styles.radioCard,
        selected ? [styles.radioCardOn, { borderColor: accent }] : null,
      ]}
    >
      <View
        style={[
          styles.radio,
          checkbox && styles.checkboxShape,
          selected && { borderColor: accent, backgroundColor: accent },
        ]}
      >
        {selected ? (
          checkbox ? (
            <Icon name="done" size={14} color={colors.white} strokeWidth={3} />
          ) : (
            <View style={styles.radioDot} />
          )
        ) : null}
      </View>
      <View style={styles.flex}>
        <AppText variant="bodySemibold">{title}</AppText>
        {helper ? (
          <AppText variant="small" color={colors.textMuted}>
            {helper}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

/** Two 44x44 buttons; minus outlined, plus ink-filled; count 18/700. */
export function Stepper({
  value,
  onChange,
  min = 0,
  max = 99,
  labelMinus,
  labelPlus,
  testID,
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  labelMinus: string;
  labelPlus: string;
  testID?: string;
}) {
  return (
    <View testID={testID} style={styles.stepper}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={labelMinus}
        disabled={value <= min}
        onPress={() => onChange(Math.max(min, value - 1))}
        style={[styles.step, styles.stepMinus, value <= min && styles.stepOff]}
      >
        <AppText variant="sectionTitleS" style={styles.stepGlyph}>
          −
        </AppText>
      </Pressable>
      <AppText variant="bodyLBold" tabular align="center" style={styles.count}>
        {value}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={labelPlus}
        disabled={value >= max}
        onPress={() => onChange(Math.min(max, value + 1))}
        style={[styles.step, styles.stepPlus, value >= max && styles.stepOff]}
      >
        <AppText
          variant="sectionTitleS"
          color={colors.white}
          style={styles.stepGlyph}
        >
          +
        </AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  choice: {
    minHeight: size.chip,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  choiceOff: {
    backgroundColor: colors.bg,
    borderStyle: 'dashed',
    borderColor: colors.border,
  },
  struck: { textDecorationLine: 'line-through' },
  filter: {
    minHeight: size.filterChip,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  filterOn: { backgroundColor: colors.leafSoft, borderColor: colors.leaf },
  track: {
    flexDirection: 'row',
    backgroundColor: colors.indigoSoft,
    borderRadius: radius.md,
    padding: 4,
    gap: 4,
  },
  segment: {
    flex: 1,
    borderRadius: radius.segment,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  segmentOn: { backgroundColor: colors.surface, ...elevation.shadowSm },
  radioCardOn: { borderWidth: 2, padding: 11 },
  radioCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxShape: { borderRadius: 5 },
  radioDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.white,
  },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  step: {
    width: size.touch,
    height: size.touch,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepMinus: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  stepPlus: { backgroundColor: colors.ink },
  stepOff: { opacity: 0.4 },
  stepGlyph: { lineHeight: 24 },
  count: { minWidth: 36 },
});
