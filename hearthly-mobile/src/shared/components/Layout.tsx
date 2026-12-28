import React, { useContext, useEffect } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { NavigationContext } from '@react-navigation/native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { colors, spacing } from '@/shared/theme';
import { useBarColors, useHeaderTone } from './HeaderTone';
import { AppText } from './Text';
import { IconButton } from './Buttons';
import { StepProgress } from './Surfaces';
import { Reveal } from './Motion';

type ScreenProps = {
  children: React.ReactNode;
  /** TopBar or custom header rendered above the content. */
  header?: React.ReactNode;
  /** StickyFooter. A screen has a footer or a tab bar, never both. */
  footer?: React.ReactNode;
  scroll?: boolean;
  background?: string;
  /** 24 on sign-up screens, 20 otherwise. */
  gutter?: number;
  gap?: number;
  contentStyle?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * Sets the status bar style whenever the calling screen gains focus (at once
 * outside a navigator, e.g. in tests). Set directly rather than with a
 * <StatusBar> element: screens stay mounted under the one on top, so the
 * element stack would not follow the focused screen.
 */
export function useStatusBarStyle(style: 'light-content' | 'dark-content') {
  const navigation = useContext(NavigationContext);
  useEffect(() => {
    if (!navigation) {
      StatusBar.setBarStyle(style, true);
      return;
    }
    if (navigation.isFocused()) {
      StatusBar.setBarStyle(style, true);
    }
    return navigation.addListener('focus', () =>
      StatusBar.setBarStyle(style, true),
    );
  }, [navigation, style]);
}

export function Screen({
  children,
  header,
  footer,
  scroll,
  background = colors.bg,
  gutter = spacing.gutter,
  gap = spacing.md,
  contentStyle,
  testID,
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  // The brand bar also paints the status bar area, so it starts at the top edge.
  const tone = useHeaderTone();
  const branded = !!header && tone === 'brand';
  useStatusBarStyle(branded ? 'light-content' : 'dark-content');
  const body = [
    { paddingHorizontal: gutter, gap },
    !scroll && styles.fill,
    contentStyle,
  ];
  // The content enters with a short fade and lift (see Motion.tsx).
  return (
    <SafeAreaView
      testID={testID}
      edges={
        branded
          ? footer
            ? []
            : ['bottom']
          : footer
          ? ['top']
          : ['top', 'bottom']
      }
      style={[styles.safe, { backgroundColor: background }]}
    >
      {branded ? (
        <View
          testID="brand-bar"
          style={[styles.brandBar, { paddingTop: insets.top }]}
        >
          {header}
        </View>
      ) : (
        header
      )}
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {scroll ? (
          <ScrollView
            style={styles.fill}
            contentContainerStyle={styles.scrollPad}
            keyboardShouldPersistTaps="handled"
          >
            <Reveal style={body}>{children}</Reveal>
          </ScrollView>
        ) : (
          <Reveal style={body}>{children}</Reveal>
        )}
        {footer}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

type TopBarProps = {
  onBack?: () => void;
  backLabel?: string;
  title?: string;
  subtitle?: string;
  /** Step label ("Step 1 of 2" / "चरण 2 / 4"). */
  stepLabel?: string;
  right?: React.ReactNode;
  gutter?: number;
  /** When set, a StepProgress strip is drawn under the bar. */
  progress?: { current: number; total: number; partner?: boolean };
};

/**
 * Padding 12 12 4, 44 back target, title screenTitle 22. On the brand bar the
 * content is light (white title and icons, muted step label, dark track).
 */
export function TopBar({
  onBack,
  backLabel = 'Back',
  title,
  subtitle,
  stepLabel,
  right,
  gutter = spacing.signupGutter,
  progress,
}: TopBarProps) {
  const bar = useBarColors();
  return (
    <View style={progress ? styles.topBarWithProgress : undefined}>
      <View style={styles.topBar}>
        {onBack ? (
          <IconButton
            icon="back"
            onPress={onBack}
            accessibilityLabel={backLabel}
            color={bar.foreground}
          />
        ) : (
          <View style={styles.backSpacer} />
        )}
        <View style={styles.topTitle}>
          {title ? (
            <AppText
              variant="screenTitle"
              color={bar.foreground}
              numberOfLines={1}
            >
              {title}
            </AppText>
          ) : null}
          {subtitle ? (
            <AppText variant="small" color={bar.muted}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
        {stepLabel ? (
          <AppText variant="bodySSemibold" color={bar.muted}>
            {stepLabel}
          </AppText>
        ) : null}
        {right}
      </View>
      {progress ? (
        <View style={{ paddingHorizontal: gutter }}>
          <StepProgress
            {...progress}
            trackColor={
              bar.background === 'transparent' ? undefined : bar.track
            }
          />
        </View>
      ) : null}
    </View>
  );
}

/** White, top 1px border, padding 14 20 18 + safe area, gap 12. */
export function StickyFooter({
  children,
  gutter = spacing.signupGutter,
}: {
  children: React.ReactNode;
  gutter?: number;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.footer,
        {
          paddingHorizontal: gutter,
          paddingBottom: 18 + insets.bottom,
        },
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  fill: { flex: 1 },
  scrollPad: { paddingTop: 8, paddingBottom: 24 },
  brandBar: { backgroundColor: colors.ink, paddingBottom: 8 },
  topBarWithProgress: { paddingBottom: 4 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 4,
    paddingHorizontal: 12,
    gap: 8,
    minHeight: 60,
  },
  backSpacer: { width: 12 },
  topTitle: { flex: 1 },
  footer: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 14,
    gap: 12,
  },
});
