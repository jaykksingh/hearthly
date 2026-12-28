import React, { useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, radius } from '@/shared/theme';
import { AppText } from './Text';
import { SecondaryButton } from './Buttons';
import { Banner } from './Surfaces';
import { Icon, IconName } from './Icon';
import { formatDate, formatTime } from '@/shared/format';

/** Loading placeholder block in indigoSoft; pulses unless reduce-motion. */
export function Skeleton({
  width = '100%',
  height = 16,
  rounded = radius.sm,
  style,
}: {
  width?: number | `${number}%`;
  height?: number;
  rounded?: number;
  style?: ViewStyle;
}) {
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then(reduce => {
      if (cancelled || reduce) {
        return;
      }
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(opacity, {
            toValue: 0.55,
            duration: 700,
            useNativeDriver: true,
          }),
          Animated.timing(opacity, {
            toValue: 1,
            duration: 700,
            useNativeDriver: true,
          }),
        ]),
      );
      loop.start();
    });
    return () => {
      cancelled = true;
      loop?.stop();
    };
  }, [opacity]);
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          width,
          height,
          borderRadius: rounded,
          backgroundColor: colors.indigoSoft,
          opacity,
        },
        style,
      ]}
    />
  );
}

/** A few stacked skeleton rows for list or form loading. */
export function SkeletonList({ rows = 3 }: { rows?: number }) {
  return (
    <View style={styles.list} accessibilityLabel="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} height={64} rounded={radius.card} />
      ))}
    </View>
  );
}

/** Danger Banner plus a retry action. */
export function ErrorState({
  message,
  onRetry,
  retryLabel,
}: {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.error}>
      <Banner tone="danger" message={message} />
      {onRetry ? (
        <SecondaryButton
          compact
          title={retryLabel ?? t('common.retry')}
          onPress={onRetry}
        />
      ) : null}
    </View>
  );
}

/**
 * The shared Offline state (C33, PLT-OFF-01): used by every screen that has
 * nothing cached to show. Retry re-checks connectivity and reloads.
 */
export function OfflineState({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <View testID="offline-state" style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Icon name="offline" size={26} color={colors.textMuted} />
      </View>
      <AppText variant="sectionTitleS" align="center">
        {t('offline.title')}
      </AppText>
      <AppText variant="body" color={colors.textMuted} align="center">
        {t('offline.message')}
      </AppText>
      <SecondaryButton compact title={t('common.retry')} onPress={onRetry} />
    </View>
  );
}

/** "Showing saved data" cue with the time it was last updated. */
export function LastUpdatedBanner({ at }: { at: number | null }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'hi' ? 'hi' : 'en';
  return (
    <Banner
      tone="neutral"
      icon="offline"
      testID="last-updated"
      message={
        at
          ? t('offline.lastUpdated', {
              date: formatDate(at, lang),
              time: formatTime(at, lang),
            })
          : t('offline.savedData')
      }
    />
  );
}

/** Icon, one line, one action. */
export function EmptyState({
  icon = 'empty',
  message,
  actionLabel,
  onAction,
}: {
  icon?: IconName;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Icon name={icon} size={26} color={colors.textMuted} />
      </View>
      <AppText variant="body" color={colors.textMuted} align="center">
        {message}
      </AppText>
      {actionLabel && onAction ? (
        <SecondaryButton compact title={actionLabel} onPress={onAction} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  error: { gap: 10 },
  empty: { alignItems: 'center', gap: 12, paddingVertical: 32 },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.indigoSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
