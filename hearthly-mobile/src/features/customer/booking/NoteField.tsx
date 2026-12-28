import React from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { AppText } from '@/shared/components';
import { colors, fonts, radius } from '@/shared/theme';

/** A multi-line text box with the same border as TextField. */
export default function NoteField({
  label,
  optionalLabel,
  helper,
  value,
  onChangeText,
  maxLength = 1000,
  testID,
}: {
  label: string;
  optionalLabel?: string;
  helper?: string;
  value: string;
  onChangeText: (v: string) => void;
  maxLength?: number;
  testID?: string;
}) {
  return (
    <View style={styles.group}>
      <AppText variant="bodySSemibold">
        {label}
        {optionalLabel ? (
          <AppText
            variant="bodyS"
            color={colors.textMuted}
          >{` ${optionalLabel}`}</AppText>
        ) : null}
      </AppText>
      <TextInput
        testID={testID}
        accessibilityLabel={label}
        multiline
        textAlignVertical="top"
        maxLength={maxLength}
        placeholderTextColor={colors.textMuted}
        value={value}
        onChangeText={onChangeText}
        style={styles.input}
      />
      {helper ? (
        <AppText variant="caption" color={colors.textMuted}>
          {helper}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 6 },
  input: {
    minHeight: 96,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.body.regular,
    fontSize: 16,
    lineHeight: 24,
    color: colors.ink,
  },
});
