import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colors, radius } from '@/shared/theme';
import { AppText } from './Text';
import { Icon, IconName, iconSize } from './Icon';

/** White, 1px border, radius 14, padding 14 16. No shadow. */
export function Card({
  children,
  style,
  testID,
}: {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  return (
    <View testID={testID} style={[styles.card, style]}>
      {children}
    </View>
  );
}

export type PillTone = 'success' | 'warning' | 'danger' | 'neutral';

const pillColors: Record<PillTone, { bg: string; fg: string }> = {
  success: { bg: colors.leafSoft, fg: colors.leafText },
  warning: { bg: colors.marigoldSoft, fg: colors.marigoldText },
  danger: { bg: colors.roseSoft, fg: colors.roseText },
  neutral: { bg: colors.indigoSoft, fg: colors.ink },
};

/** 13/700, padding 4 10, pill. Badge variant adds a 14 px icon. */
export function StatusPill({
  label,
  tone = 'neutral',
  icon,
  dense,
  testID,
}: {
  label: string;
  tone?: PillTone;
  icon?: IconName;
  dense?: boolean;
  testID?: string;
}) {
  const c = pillColors[tone];
  return (
    <View
      testID={testID}
      style={[
        styles.pill,
        dense ? styles.pillDense : styles.pillRegular,
        { backgroundColor: c.bg },
      ]}
    >
      {icon ? <Icon name={icon} size={iconSize.pill} color={c.fg} /> : null}
      <AppText variant="smallBold" color={c.fg}>
        {label}
      </AppText>
    </View>
  );
}

/** Initials circle (no photos until the selfie is approved). */
export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(w => Array.from(w)[0] ?? '')
    .join('')
    .toUpperCase();
  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2 },
      ]}
    >
      <AppText variant="bodyLBold">{initials}</AppText>
    </View>
  );
}

/** Avatar, name 17/700, meta 14 muted, trailing status pill. */
export function WorkerCard({
  name,
  meta,
  status,
  avatarSize = 44,
}: {
  name: string;
  meta?: string;
  status?: { label: string; tone?: PillTone; icon?: IconName };
  avatarSize?: number;
}) {
  return (
    <Card style={styles.worker}>
      <Avatar name={name} size={avatarSize} />
      <View style={styles.flex}>
        <AppText variant="bodyLBold">{name}</AppText>
        {meta ? (
          <AppText variant="caption" color={colors.textMuted}>
            {meta}
          </AppText>
        ) : null}
      </View>
      {status ? <StatusPill {...status} /> : null}
    </Card>
  );
}

export type BannerTone =
  | 'info'
  | 'success'
  | 'warning'
  | 'danger'
  | 'neutral';

const bannerColors: Record<
  BannerTone,
  { bg: string; fg: string; icon: IconName }
> = {
  info: { bg: colors.marigoldSoft, fg: colors.ink, icon: 'info' },
  success: { bg: colors.leafSoft, fg: colors.leafText, icon: 'success' },
  warning: { bg: colors.marigoldSoft, fg: colors.ink, icon: 'warning' },
  danger: { bg: colors.roseSoft, fg: colors.roseText, icon: 'warning' },
  neutral: { bg: colors.indigoSoft, fg: colors.ink, icon: 'info' },
};

/** Radius 12, padding 12 14, 22 px icon, text 14-15 / 1.45. No stripe. */
export function Banner({
  tone = 'info',
  title,
  message,
  icon,
  action,
  testID,
}: {
  tone?: BannerTone;
  title?: string;
  message: string;
  icon?: IconName;
  /** Trailing element, e.g. a retry link. */
  action?: React.ReactNode;
  testID?: string;
}) {
  const c = bannerColors[tone];
  return (
    <View
      testID={testID}
      accessibilityRole={tone === 'danger' ? 'alert' : undefined}
      style={[styles.banner, { backgroundColor: c.bg }]}
    >
      <Icon
        name={icon ?? c.icon}
        size={iconSize.banner}
        color={
          tone === 'info' || tone === 'warning' ? colors.marigoldText : c.fg
        }
      />
      <View style={styles.flex}>
        {title ? (
          <AppText variant="bodySSemibold" color={c.fg}>
            {title}
          </AppText>
        ) : null}
        <AppText variant="bodyS" color={c.fg} style={styles.bannerText}>
          {message}
        </AppText>
        {action}
      </View>
    </View>
  );
}

/**
 * Equal segments, gap 6, height 4 (customer, marigold) or 5 (partner, leaf).
 * The "Step n of m" / "चरण n / m" label is rendered by the TopBar.
 */
export function StepProgress({
  current,
  total,
  partner,
  trackColor,
  testID,
}: {
  current: number;
  total: number;
  partner?: boolean;
  /** Colour of the steps still to do (the brand bar uses a dark track). */
  trackColor?: string;
  testID?: string;
}) {
  return (
    <View
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 1, max: total, now: current }}
      style={styles.progress}
    >
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          style={[
            styles.segment,
            partner ? styles.segmentPartner : styles.segmentCustomer,
            {
              backgroundColor:
                i < current
                  ? partner
                    ? colors.leaf
                    : colors.marigold
                  : trackColor ?? colors.border,
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
  },
  pillRegular: { paddingVertical: 4 },
  pillDense: { paddingVertical: 2 },
  avatar: {
    backgroundColor: colors.indigoSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  worker: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  banner: {
    flexDirection: 'row',
    gap: 12,
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'flex-start',
  },
  bannerText: { lineHeight: 22 },
  progress: { flexDirection: 'row', gap: 6 },
  segment: { flex: 1 },
  segmentCustomer: { height: 4, borderRadius: 2 },
  segmentPartner: { height: 5, borderRadius: 3 },
});
