import React, { useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText, BottomSheet, SecondaryButton } from '@/shared/components';
import {
  demoFlags,
  resetDemoFlags,
  setDemoFlag,
  type DemoFlags,
} from '@/config/demo';
import { jump, resetToCustomerApp, resetToPartnerApp } from '@/navigation/flow';
import { NEW_BOOKING_ID } from '@/features/customer/data';
import { colors, radius } from '@/shared/theme';

export const APP_VERSION = '1.0.0';

type Role = 'customer' | 'partner';

type Jump = {
  key: string;
  label: string;
  flag?: keyof DemoFlags;
  roles: Role[];
  go: () => void;
};

/** Rare states a reviewer cannot reach by tapping through the normal flow. */
const JUMPS: Jump[] = [
  {
    key: 'notApproved',
    label: 'Partner review: not approved',
    roles: ['partner'],
    go: () => jump('PartnerReview', { status: 'not_approved' }),
  },
  {
    key: 'camera',
    label: 'Camera permission denied (selfie)',
    flag: 'cameraDenied',
    roles: ['partner'],
    go: () => jump('PartnerOnboarding', { screen: 'Identity' }),
  },
  {
    key: 'location',
    label: 'Location denied (address)',
    flag: 'locationDenied',
    roles: ['customer'],
    go: () =>
      jump('CustomerOnboarding', {
        screen: 'Address',
        params: { fullName: 'Anita Sharma', email: '' },
      }),
  },
  {
    key: 'payment',
    label: 'Payment failure',
    flag: 'paymentFails',
    roles: ['customer'],
    go: () =>
      jump('CustomerApp', {
        screen: 'JobPay',
        params: { id: NEW_BOOKING_ID },
      }),
  },
  {
    key: 'inbox',
    label: 'Empty inbox',
    flag: 'emptyInbox',
    roles: ['customer', 'partner'],
    go: () => {},
  },
  {
    key: 'expired',
    label: 'Expired document',
    flag: 'expiredDocument',
    roles: ['partner'],
    go: () => jump('PartnerApp', { screen: 'Tabs', params: { screen: 'Profile' } }),
  },
];

/** Where the empty-inbox jump goes. */
const inboxJump = (role: Role) =>
  role === 'customer'
    ? jump('CustomerApp', { screen: 'Notifications', params: undefined })
    : jump('PartnerApp', { screen: 'Notifications', params: undefined });

/**
 * The discreet Demo switcher: a long press on the app version opens a sheet
 * that toggles the offline state and jumps to rare states. Local state plus
 * the module-level `demoFlags`; there is no context.
 */
export function DemoSheet({
  visible,
  onClose,
  role,
}: {
  visible: boolean;
  onClose: () => void;
  role: Role;
}) {
  const [, force] = useState(0);
  const rerender = () => force(n => n + 1);
  const remount = role === 'customer' ? resetToCustomerApp : resetToPartnerApp;

  const toggleOffline = (v: boolean) => {
    setDemoFlag('offline', v);
    rerender();
    onClose();
    // Screens read the flag as they mount: start the app fresh.
    remount();
  };

  const run = (j: Jump) => {
    if (j.flag) {
      setDemoFlag(j.flag, true);
    }
    onClose();
    if (j.key === 'inbox') {
      inboxJump(role);
    } else {
      j.go();
    }
  };

  const reset = () => {
    resetDemoFlags();
    onClose();
    remount();
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Demo switcher">
      <AppText variant="caption" color={colors.textMuted}>
        For reviewing rare states with sample data. Not part of the product.
      </AppText>
      <View style={styles.row}>
        <AppText variant="bodySemibold" style={styles.flex}>
          Offline
        </AppText>
        <Switch
          testID="demo-offline"
          value={demoFlags.offline}
          onValueChange={toggleOffline}
          accessibilityLabel="Offline"
          trackColor={{ false: colors.border, true: colors.leaf }}
          thumbColor={colors.white}
        />
      </View>
      {JUMPS.filter(j => j.roles.includes(role)).map(j => (
        <SecondaryButton
          key={j.key}
          title={j.label}
          onPress={() => run(j)}
          testID={`demo-${j.key}`}
        />
      ))}
      <SecondaryButton
        title="Reset demo states"
        onPress={reset}
        testID="demo-reset"
      />
    </BottomSheet>
  );
}

/**
 * "Version 1.0.0" line for Account / Profile. A long press opens the Demo
 * switcher.
 */
export default function VersionLabel({ role }: { role: Role }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        testID="app-version"
        accessibilityRole="text"
        accessibilityHint="Long press for the demo switcher"
        onLongPress={() => setOpen(true)}
        delayLongPress={600}
        style={styles.version}
      >
        <AppText variant="caption" color={colors.textMuted} align="center">
          {t('common.version', { version: APP_VERSION })}
        </AppText>
      </Pressable>
      <DemoSheet visible={open} onClose={() => setOpen(false)} role={role} />
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    backgroundColor: colors.bg,
  },
  version: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
