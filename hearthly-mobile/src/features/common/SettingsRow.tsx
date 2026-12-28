import React from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { AppText, Icon, type IconName } from '@/shared/components';
import { colors, radius } from '@/shared/theme';

/** Tappable settings row: icon, label, optional note, chevron or switch. */
export default function SettingsRow({
  icon,
  label,
  note,
  onPress,
  toggle,
  disabled,
  testID,
}: {
  icon: IconName;
  label: string;
  note?: string;
  onPress?: () => void;
  toggle?: { value: boolean; onChange: (v: boolean) => void };
  disabled?: boolean;
  testID?: string;
}) {
  const body = (
    <>
      <Icon name={icon} size={20} color={colors.ink} />
      <View style={styles.flex}>
        <AppText variant="bodySemibold">{label}</AppText>
        {note ? (
          <AppText variant="caption" color={colors.textMuted}>
            {note}
          </AppText>
        ) : null}
      </View>
      {toggle ? (
        <Switch
          value={toggle.value}
          onValueChange={toggle.onChange}
          disabled={disabled}
          accessibilityLabel={label}
          trackColor={{ false: colors.border, true: colors.leaf }}
          thumbColor={colors.white}
        />
      ) : onPress ? (
        <Icon name="next" size={18} color={colors.textMuted} />
      ) : null}
    </>
  );
  if (!onPress || toggle) {
    return (
      <View testID={testID} style={[styles.row, disabled && styles.off]}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.row, disabled && styles.off]}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  off: { opacity: 0.55 },
});
