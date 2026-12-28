import React, { useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

/**
 * Motion rules: short and calm. Content fades in while moving up a few points
 * (260 ms, ease-out); lists stagger by 50 ms per item. With the OS "Reduce
 * motion" setting on, everything appears at once.
 */
export const motion = {
  enterMs: 260,
  staggerMs: 50,
  distance: 12,
} as const;

let reduceMotion = false;

/** Read the OS setting once at startup (App), and keep it up to date. */
export async function initReduceMotion() {
  try {
    reduceMotion = await AccessibilityInfo.isReduceMotionEnabled();
  } catch {
    reduceMotion = false;
  }
  AccessibilityInfo.addEventListener('reduceMotionChanged', v => {
    reduceMotion = v;
  });
}

export const isReduceMotion = () => reduceMotion;

type RevealProps = {
  children: React.ReactNode;
  /** Position in a list: each step waits `motion.staggerMs` longer. */
  index?: number;
  delay?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * Fades its content in and lifts it into place once, when it first mounts.
 * Uses the native driver (opacity and transform only).
 */
export function Reveal({
  children,
  index = 0,
  delay = 0,
  style,
  testID,
}: RevealProps) {
  const skip = reduceMotion;
  const progress = useRef(new Animated.Value(skip ? 1 : 0)).current;
  useEffect(() => {
    if (skip) {
      return;
    }
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: motion.enterMs,
      delay: delay + index * motion.staggerMs,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [progress, skip, delay, index]);
  return (
    <Animated.View
      testID={testID}
      style={[
        style,
        {
          opacity: progress,
          transform: [
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [motion.distance, 0],
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
