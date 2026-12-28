import React, { useEffect, useRef } from 'react';
import { Animated, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { barColors, colors, radius } from '@/shared/theme';
import { AppText } from './Text';
import { DestructiveButton, PrimaryButton } from './Buttons';
import { Icon, IconName, iconSize } from './Icon';
import { isReduceMotion } from './Motion';

/**
 * Scrim plus white sheet, top radius 20, drag handle 40x4. Dismissed by the
 * scrim unless `dismissable` is false (decisions that need an answer).
 */
export function BottomSheet({
  visible,
  onClose,
  title,
  children,
  dismissable = true,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  dismissable?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={dismissable ? onClose : undefined}
    >
      <Pressable
        accessibilityLabel="Close"
        style={styles.scrim}
        onPress={dismissable ? onClose : undefined}
      />
      <View style={[styles.sheet, { paddingBottom: 10 + insets.bottom }]}>
        <View style={styles.handle} />
        {title ? (
          <AppText variant="sectionTitle" style={styles.sheetTitle}>
            {title}
          </AppText>
        ) : null}
        <View style={styles.sheetBody}>{children}</View>
      </View>
    </Modal>
  );
}

/** Confirm dialog: safe primary first, destructive action second. */
export function ConfirmDialog({
  visible,
  title,
  message,
  keepLabel,
  confirmLabel,
  onKeep,
  onConfirm,
  loading,
}: {
  visible: boolean;
  title: string;
  message?: string;
  keepLabel: string;
  confirmLabel: string;
  onKeep: () => void;
  onConfirm: () => void;
  loading?: boolean;
}) {
  return (
    <BottomSheet visible={visible} onClose={onKeep} title={title}>
      {message ? (
        <AppText variant="body" color={colors.textMuted}>
          {message}
        </AppText>
      ) : null}
      <PrimaryButton sheet title={keepLabel} onPress={onKeep} />
      <DestructiveButton
        title={confirmLabel}
        onPress={onConfirm}
        loading={loading}
      />
    </BottomSheet>
  );
}

type TabMeta = { label: string; icon: IconName };

/** Active-tab pill: the brand bar (customer) or a light bar (partner). */
const tabTheme = (partner?: boolean) =>
  partner
    ? {
        bar: colors.surface,
        pill: colors.leafSoft,
        activeIcon: colors.leafText,
        activeLabel: colors.leafText,
        idle: colors.textMuted,
      }
    : {
        bar: barColors.background,
        pill: colors.marigold,
        activeIcon: colors.ink,
        activeLabel: barColors.accent,
        idle: barColors.muted,
      };

/**
 * Custom tab bar for React Navigation: 4 equal tabs. Customer: brand ink bar
 * with rounded top corners; the active tab shows a marigold pill behind its
 * icon and a soft-marigold bold label. Partner: light bar, leaf pill. The pill
 * springs in on the tab that becomes active (no motion with Reduce motion).
 */
export function BottomTabBar({
  state,
  navigation,
  tabs,
  partner,
}: BottomTabBarProps & {
  tabs: Record<string, TabMeta>;
  partner?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const theme = tabTheme(partner);
  return (
    <View
      testID="tab-bar"
      style={[
        styles.tabBar,
        partner ? styles.tabBarLight : styles.tabBarBrand,
        { backgroundColor: theme.bar, paddingBottom: 10 + insets.bottom },
      ]}
    >
      {state.routes.map((route, index) => {
        const meta = tabs[route.name];
        if (!meta) {
          return null;
        }
        const focused = state.index === index;
        return (
          <TabItem
            key={route.key}
            meta={meta}
            focused={focused}
            partner={partner}
            theme={theme}
            onPress={() => {
              const e = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!focused && !e.defaultPrevented) {
                navigation.navigate(route.name);
              }
            }}
          />
        );
      })}
    </View>
  );
}

function TabItem({
  meta,
  focused,
  partner,
  theme,
  onPress,
}: {
  meta: TabMeta;
  focused: boolean;
  partner?: boolean;
  theme: ReturnType<typeof tabTheme>;
  onPress: () => void;
}) {
  const active = useRef(new Animated.Value(focused ? 1 : 0)).current;
  useEffect(() => {
    if (isReduceMotion()) {
      active.setValue(focused ? 1 : 0);
      return;
    }
    const anim = Animated.spring(active, {
      toValue: focused ? 1 : 0,
      speed: 18,
      bounciness: 6,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [active, focused]);
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={meta.label}
      onPress={onPress}
      style={styles.tab}
    >
      <View style={styles.tabIconSlot}>
        <Animated.View
          testID={focused ? 'tab-pill' : undefined}
          style={[
            styles.tabPill,
            {
              backgroundColor: theme.pill,
              opacity: active,
              transform: [
                {
                  scaleX: active.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.4, 1],
                  }),
                },
              ],
            },
          ]}
        />
        <Icon
          name={meta.icon}
          size={partner ? iconSize.partnerTab : iconSize.customerTab}
          color={focused ? theme.activeIcon : theme.idle}
          strokeWidth={focused ? 2.4 : 2}
        />
      </View>
      <AppText
        variant={focused ? 'smallBold' : 'small'}
        color={focused ? theme.activeLabel : theme.idle}
        style={partner ? styles.tabLabelPartner : styles.tabLabel}
        numberOfLines={1}
      >
        {meta.label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: colors.scrim },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingTop: 10,
    paddingHorizontal: 20,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    marginBottom: 12,
  },
  sheetTitle: { marginBottom: 10 },
  sheetBody: { gap: 10 },
  tabBar: {
    flexDirection: 'row',
    paddingTop: 8,
    paddingHorizontal: 8,
  },
  tabBarBrand: {
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
  },
  tabBarLight: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  tabIconSlot: {
    width: 64,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabPill: {
    ...StyleSheet.absoluteFill,
    borderRadius: 16,
  },
  tabLabel: { fontSize: 12 },
  tabLabelPartner: { fontSize: 13 },
  tab: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
});
