import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { AppText } from '@/shared/components';
import { formatCountdown } from '@/shared/format';
import { colors } from '@/shared/theme';

const SIZE = 132;
const STROKE = 10;
const R = (SIZE - STROKE) / 2;
const C = 2 * Math.PI * R;

/** Countdown ring: arc shrinks as the time runs out; red in the last 10 s. */
export function CountdownRing({
  secondsLeft,
  totalSeconds,
  label,
}: {
  secondsLeft: number;
  totalSeconds: number;
  label: string;
}) {
  const frac = totalSeconds > 0 ? Math.min(1, secondsLeft / totalSeconds) : 0;
  const color = secondsLeft <= 10 ? colors.rose : colors.leaf;
  return (
    <View
      style={styles.wrap}
      accessible
      accessibilityLabel={`${formatCountdown(secondsLeft)} ${label}`}
      accessibilityLiveRegion="polite"
      testID="countdown-ring"
    >
      <Svg width={SIZE} height={SIZE}>
        <Circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={R}
          stroke={colors.border}
          strokeWidth={STROKE}
          fill="none"
        />
        <Circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={R}
          stroke={color}
          strokeWidth={STROKE}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${C}`}
          strokeDashoffset={C * (1 - frac)}
          transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
        />
      </Svg>
      <View style={styles.center} pointerEvents="none">
        <AppText variant="displayL" tabular color={color}>
          {formatCountdown(secondsLeft)}
        </AppText>
        <AppText variant="small" color={colors.textMuted}>
          {label}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: SIZE, height: SIZE, alignSelf: 'center' },
  center: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
