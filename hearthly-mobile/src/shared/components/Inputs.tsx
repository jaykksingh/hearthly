import React, { useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';
import {
  centeredLine,
  colors,
  fonts,
  naturalLineHeight,
  radius,
  size,
} from '@/shared/theme';
import { formatPhoneInput, nationalDigits } from '@/shared/format';
import { useTranslation } from 'react-i18next';
import { requestPhoneHint } from '@/shared/lib/phoneHint';
import { Icon } from './Icon';
import { AppText } from './Text';

type FieldProps = Omit<TextInputProps, 'style' | 'value' | 'onChangeText'> & {
  value: string;
  onChangeText: (v: string) => void;
  label?: string;
  /** Appends "(optional)" muted after the label. */
  optionalLabel?: string;
  helper?: string;
  /** Error message; turns the border rose. The value is never cleared. */
  error?: string | null;
  /** Partner screens use leaf focus borders and 60 high fields. */
  partner?: boolean;
  dense?: boolean;
  /**
   * A clear (x) button inside the field, shown only while it is being edited
   * and has text. Default on for single-line fields.
   */
  clearable?: boolean;
  testID?: string;
};

/** Room for the clear button at the end of the field. */
const CLEAR_SLOT = 44;

function borderFor(
  focused: boolean,
  filled: boolean,
  error: boolean,
  partner: boolean,
) {
  if (error) {
    return { width: 2, color: colors.rose };
  }
  if (focused || filled) {
    return { width: 2, color: partner ? colors.leaf : colors.ink };
  }
  return { width: 1, color: colors.border };
}

export function TextField({
  label,
  optionalLabel,
  helper,
  error,
  partner,
  dense,
  clearable = true,
  value,
  onChangeText,
  testID,
  ...rest
}: FieldProps) {
  const { t } = useTranslation();
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const b = borderFor(focused, value.length > 0, !!error, !!partner);
  const height = partner
    ? size.inputPartner
    : dense
    ? size.inputDense
    : size.input;
  const showClear =
    clearable &&
    !rest.multiline &&
    rest.editable !== false &&
    focused &&
    value.length > 0;
  return (
    <View style={styles.group}>
      {label ? (
        <AppText variant="bodySSemibold">
          {label}
          {optionalLabel ? (
            <AppText
              variant="bodyS"
              color={colors.textMuted}
            >{` ${optionalLabel}`}</AppText>
          ) : null}
        </AppText>
      ) : null}
      <View>
        <TextInput
          ref={inputRef}
          testID={testID}
          accessibilityLabel={label}
          placeholderTextColor={colors.textMuted}
          {...rest}
          value={value}
          onChangeText={onChangeText}
          onFocus={e => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={e => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          style={[
            styles.input,
            rest.multiline && styles.inputMultiline,
            {
              height,
              borderWidth: b.width,
              borderColor: b.color,
              paddingLeft: 15 - b.width,
              paddingRight: showClear ? CLEAR_SLOT : 15 - b.width,
            },
          ]}
        />
        {showClear ? (
          <Pressable
            testID={testID ? `${testID}-clear` : undefined}
            accessibilityRole="button"
            accessibilityLabel={
              label
                ? t('common.clearField', { field: label })
                : t('common.clear')
            }
            hitSlop={6}
            onPress={() => {
              onChangeText('');
              inputRef.current?.focus();
            }}
            style={styles.clear}
          >
            <View style={styles.clearDot}>
              <Icon
                name="close"
                size={14}
                color={colors.white}
                strokeWidth={2.6}
              />
            </View>
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <AppText
          variant="captionSemibold"
          color={colors.roseText}
          accessibilityLiveRegion="polite"
        >
          {error}
        </AppText>
      ) : helper ? (
        <AppText variant="caption" color={colors.textMuted}>
          {helper}
        </AppText>
      ) : null}
    </View>
  );
}

type PhoneProps = {
  /** National digits (no +91), up to 10. */
  value: string;
  onChange: (digits: string) => void;
  label?: string;
  error?: string | null;
  helper?: string;
  partner?: boolean;
  editable?: boolean;
  autoFocus?: boolean;
  /**
   * Android only: offer the device's number (Google Phone Number Hint) once per
   * mount when the field is focused while empty. Default true.
   */
  phoneHint?: boolean;
  testID?: string;
};

/** Fixed +91 prefix cell, 5+5 formatting, numeric keypad. */
export function PhoneField({
  value,
  onChange,
  label,
  error,
  helper,
  partner,
  editable = true,
  autoFocus,
  phoneHint = true,
  testID,
}: PhoneProps) {
  const [focused, setFocused] = useState(false);
  const hintAsked = useRef(false);
  const valueRef = useRef(value);
  valueRef.current = value;
  const handleFocus = () => {
    setFocused(true);
    if (
      !phoneHint ||
      Platform.OS !== 'android' ||
      hintAsked.current ||
      valueRef.current.length > 0
    ) {
      return;
    }
    hintAsked.current = true;
    requestPhoneHint().then(number => {
      // Fill only; never submit. Skip if the user typed meanwhile.
      if (number && valueRef.current.length === 0) {
        onChange(number);
      }
    });
  };
  const b = borderFor(focused, value.length > 0, !!error, !!partner);
  const height = partner ? size.inputPartner : size.input;
  return (
    <View style={styles.group}>
      {label ? <AppText variant="bodySSemibold">{label}</AppText> : null}
      <View
        style={[
          styles.phoneRow,
          { height, borderWidth: b.width, borderColor: b.color },
        ]}
      >
        <View style={styles.prefix}>
          <AppText variant="bodySemibold" style={styles.prefixText}>
            +91
          </AppText>
        </View>
        <TextInput
          testID={testID}
          accessibilityLabel={label}
          style={[styles.phoneInput, partner && styles.phoneInputPartner]}
          keyboardType="number-pad"
          textContentType="telephoneNumber"
          autoComplete="tel"
          maxLength={11}
          editable={editable}
          autoFocus={autoFocus}
          placeholder="98765 43210"
          placeholderTextColor={colors.border}
          value={formatPhoneInput(value)}
          onChangeText={v => onChange(nationalDigits(v))}
          onFocus={handleFocus}
          onBlur={() => setFocused(false)}
        />
      </View>
      {error ? (
        <AppText
          variant="captionSemibold"
          color={colors.roseText}
          accessibilityLiveRegion="polite"
        >
          {error}
        </AppText>
      ) : helper ? (
        <AppText variant="caption" color={colors.textMuted}>
          {helper}
        </AppText>
      ) : null}
    </View>
  );
}

type OtpProps = {
  value: string;
  onChange: (code: string) => void;
  /** 6 for sign-in, 4 for gate and start codes. */
  length?: number;
  error?: boolean;
  partner?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  /** Called once when the last digit is entered. */
  onComplete?: (code: string) => void;
  accessibilityLabel?: string;
  testID?: string;
};

/**
 * OTP boxes. One hidden TextInput owns the value so SMS autofill
 * (iOS textContentType="oneTimeCode", Android autoComplete="sms-otp") and
 * paste fill every box at once. Filled: 2px ink (partner leaf); current:
 * 2px marigold; error: 2px rose.
 */
export function OtpField({
  value,
  onChange,
  length = 6,
  error,
  partner,
  disabled,
  autoFocus,
  onComplete,
  accessibilityLabel,
  testID,
}: OtpProps) {
  const ref = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  const height = partner ? size.otpBoxPartner : size.otpBox;
  const filledColor = partner ? colors.leaf : colors.ink;
  const handle = (raw: string) => {
    const code = raw.replace(/\D/g, '').slice(0, length);
    onChange(code);
    if (code.length === length) {
      onComplete?.(code);
    }
  };
  return (
    <Pressable
      accessible={false}
      onPress={() => ref.current?.focus()}
      style={styles.otpWrap}
    >
      <View style={styles.otpRow}>
        {Array.from({ length }, (_, i) => {
          const ch = value[i] ?? '';
          const current = focused && i === Math.min(value.length, length - 1);
          const color = error
            ? colors.rose
            : current
            ? colors.marigold
            : ch
            ? filledColor
            : colors.border;
          return (
            <View
              key={i}
              style={[
                styles.otpBox,
                color === colors.border ? styles.otpBoxIdle : styles.otpBoxOn,
                { height, borderColor: color },
              ]}
            >
              <AppText variant="sectionTitle" style={styles.otpDigit}>
                {ch}
              </AppText>
            </View>
          );
        })}
      </View>
      <TextInput
        ref={ref}
        testID={testID}
        accessibilityLabel={accessibilityLabel}
        value={value}
        onChangeText={handle}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        importantForAutofill="yes"
        maxLength={length}
        editable={!disabled}
        autoFocus={autoFocus}
        caretHidden
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={styles.otpHidden}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { gap: 6 },
  input: {
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    color: colors.ink,
    fontFamily: fonts.body.regular,
    fontSize: 18,
    paddingVertical: 0,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  // Multi-line fields keep the platform default (as before the single-line centring).
  inputMultiline: { textAlignVertical: 'auto' },
  clear: {
    position: 'absolute',
    right: 4,
    top: 0,
    bottom: 0,
    width: CLEAR_SLOT - 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  prefix: {
    height: '100%',
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  // Natural line height (not the 24 of the type token): iOS would otherwise
  // draw "+91" ~4 px high; now it lines up with the digits of the input.
  prefixText: {
    fontFamily: fonts.body.semibold,
    fontSize: 18,
    lineHeight: naturalLineHeight('Hind-SemiBold', 18),
    includeFontPadding: false,
  },
  phoneInput: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 14,
    paddingVertical: 0,
    color: colors.ink,
    fontFamily: fonts.body.regular,
    fontSize: 20,
    letterSpacing: 0.8, // 0.04em at 20
    height: '100%',
    // Android: no extra font padding, so the digits sit where iOS puts them.
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  phoneInputPartner: { fontSize: 22, letterSpacing: 0.88 },
  otpWrap: { position: 'relative' },
  otpRow: { flexDirection: 'row', gap: 8 },
  otpBoxIdle: { borderWidth: 1 },
  otpBoxOn: { borderWidth: 2 },
  otpBox: {
    flex: 1,
    minWidth: 0,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 24/700, centred: a 30 px line made iOS draw the digit ~5 px high.
  otpDigit: centeredLine('Baloo2-Bold', 24, 'digits'),
  // Transparent input stretched over the boxes so a tap focuses it and the
  // OS can offer the SMS code.
  otpHidden: {
    ...StyleSheet.absoluteFill,
    opacity: 0.02,
    color: 'transparent',
  },
});
