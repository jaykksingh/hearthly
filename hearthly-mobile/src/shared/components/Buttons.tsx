import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, radius, size } from '@/shared/theme';
import { playClip, stopClip, subscribeAudio } from '@/services/audio';
import { AppText } from './Text';
import { Icon, IconName, iconSize } from './Icon';

type Common = {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  testID?: string;
};

export type PrimaryButtonProps = Common & {
  /** customer: marigold, 56 high. partner: leaf, 60 high. */
  variant?: 'customer' | 'partner';
  /** In sheets: 52 high, label 17. */
  sheet?: boolean;
  /** In a row of two: 52 high. */
  compact?: boolean;
};

export function PrimaryButton({
  title,
  onPress,
  loading,
  disabled,
  style,
  variant = 'customer',
  sheet,
  compact,
  accessibilityLabel,
  testID,
}: PrimaryButtonProps) {
  const partner = variant === 'partner';
  const inactive = !!disabled;
  const height =
    compact || sheet
      ? size.buttonSheet
      : partner
      ? size.buttonPartner
      : size.buttonCustomer;
  const fill = partner ? colors.leaf : colors.marigold;
  const pressed = partner ? colors.leafPressed : colors.marigoldPressed;
  const labelColor = inactive
    ? colors.textMuted
    : partner
    ? colors.white
    : colors.ink;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: inactive || loading, busy: loading }}
      disabled={inactive || loading}
      onPress={onPress}
      style={({ pressed: isPressed }) => [
        styles.base,
        {
          minHeight: height,
          backgroundColor: inactive
            ? colors.border
            : isPressed
            ? pressed
            : fill,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={partner ? colors.white : colors.ink}
        />
      ) : (
        <AppText
          variant="bodyLBold"
          color={labelColor}
          style={
            partner
              ? styles.labelPartner
              : sheet
              ? styles.labelSheet
              : styles.label
          }
          numberOfLines={2}
          align="center"
        >
          {title}
        </AppText>
      )}
    </Pressable>
  );
}

export type SecondaryButtonProps = Common & {
  compact?: boolean;
  /** Danger styling is DestructiveButton; this stays neutral. */
  icon?: IconName;
};

export function SecondaryButton({
  title,
  onPress,
  loading,
  disabled,
  style,
  compact,
  icon,
  accessibilityLabel,
  testID,
}: SecondaryButtonProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: !!disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        styles.outlined,
        {
          minHeight: compact ? size.buttonCompact : size.buttonSecondary,
          borderRadius: compact ? radius.sm : radius.md,
          backgroundColor: pressed ? colors.bg : colors.surface,
        },
        disabled && styles.disabledOutline,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors.ink} />
      ) : (
        <View style={styles.row}>
          {icon ? <Icon name={icon} size={iconSize.rowLarge} /> : null}
          <AppText
            variant="bodySemibold"
            color={disabled ? colors.textMuted : colors.ink}
            align="center"
            numberOfLines={2}
          >
            {title}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

/** Secondary shape with a rose border; always pair with a safe primary. */
export function DestructiveButton({
  title,
  onPress,
  loading,
  disabled,
  style,
  accessibilityLabel,
  testID,
}: Common) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: !!disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        styles.outlined,
        {
          minHeight: size.buttonSecondary,
          borderColor: colors.rose,
          backgroundColor: pressed ? colors.roseSoft : colors.surface,
        },
        disabled && styles.disabledOutline,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors.roseText} />
      ) : (
        <AppText variant="bodySemibold" color={colors.roseText} align="center">
          {title}
        </AppText>
      )}
    </Pressable>
  );
}

type IconButtonProps = {
  icon: IconName;
  onPress: () => void;
  /** Required: icon-only buttons need an accessible label. */
  accessibilityLabel: string;
  size?: number;
  color?: string;
  /** 'ink' = filled ink 52x52 radius 12 (voice note). */
  filled?: boolean;
  disabled?: boolean;
  testID?: string;
};

export function IconButton({
  icon,
  onPress,
  accessibilityLabel,
  size: iconPx = iconSize.topBar,
  color,
  filled,
  disabled,
  testID,
}: IconButtonProps) {
  const dim = filled ? 52 : size.touch;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={[
        styles.iconBtn,
        { width: dim, height: dim },
        filled && styles.iconFilled,
        disabled && styles.iconDisabled,
      ]}
    >
      <Icon
        name={icon}
        size={iconPx}
        color={color ?? (filled ? colors.white : colors.ink)}
      />
    </Pressable>
  );
}

type ListenButtonProps = {
  /** Recorded clip to play. Falls back to a no-op when absent. */
  clipUrl?: string | null;
  /** Visible label; defaults to the translated "Listen" (सुनें). */
  label?: string;
  /** Square tile (language rows) instead of the pill. */
  square?: boolean;
  accessibilityLabel?: string;
  testID?: string;
};

/** Partner ListenButton: 44 high pill, speaker 20 + "सुनें". */
export function ListenButton({
  clipUrl,
  label,
  square,
  accessibilityLabel,
  testID,
}: ListenButtonProps) {
  const { t } = useTranslation();
  const [playing, setPlaying] = useState(false);
  useEffect(
    () => subscribeAudio(url => setPlaying(!!url && url === clipUrl)),
    [clipUrl],
  );
  const text = label ?? t('common.listen');
  const toggle = () => {
    if (!clipUrl) {
      return;
    }
    if (playing) {
      stopClip();
    } else {
      playClip(clipUrl);
    }
  };
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? text}
      accessibilityState={{ selected: playing }}
      onPress={toggle}
      style={[
        square ? styles.listenSquare : styles.listenPill,
        playing && styles.listenPlaying,
      ]}
    >
      <Icon
        name="listen"
        size={square ? iconSize.partnerTab : iconSize.rowLarge}
        color={playing ? colors.leafText : colors.ink}
      />
      {square ? null : (
        <AppText variant="bodySemibold" color={colors.ink}>
          {text}
        </AppText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    flexShrink: 0,
  },
  outlined: { borderWidth: 1, borderColor: colors.border },
  disabledOutline: { opacity: 0.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: { alignItems: 'center', justifyContent: 'center' },
  iconFilled: { backgroundColor: colors.ink, borderRadius: radius.md },
  iconDisabled: { opacity: 0.4 },
  label: { fontSize: 18 },
  labelSheet: { fontSize: 17 },
  labelPartner: { fontSize: 20 },
  listenPill: {
    minHeight: size.touch,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  listenSquare: {
    width: 64,
    height: 64,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listenPlaying: { backgroundColor: colors.leafSoft, borderColor: colors.leaf },
});
