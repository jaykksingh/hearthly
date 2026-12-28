import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  BottomSheet,
  PrimaryButton,
  Screen,
  SecondaryButton,
  TopBar,
} from '@/shared/components';
import { colors } from '@/shared/theme';
import SettingsRow from '@/features/common/SettingsRow';
import type { CustomerStackParamList } from '@/types';
import { DEFAULT_PREFS } from './data';
import type { NotificationPrefs } from './types';

const KEYS: (keyof NotificationPrefs)[] = [
  'booking_updates',
  'regular_help',
  'payments',
  'offers',
];

/**
 * CUS-SUP-05: the in-app explainer shown before the phone's permission
 * prompt, and the per-topic toggles. UI only: "Allow" just flips local state.
 */
export default function NotificationSettingsScreen({
  navigation,
}: NativeStackScreenProps<CustomerStackParamList, 'NotificationSettings'>) {
  const { t } = useTranslation();
  const [granted, setGranted] = useState(false);
  const [explain, setExplain] = useState(false);
  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_PREFS);

  return (
    <Screen
      scroll
      gap={14}
      testID="notification-settings-screen"
      header={
        <TopBar
          onBack={() => navigation.goBack()}
          backLabel={t('common.back')}
          title={t('notifications.settings.title')}
        />
      }
    >
      <View style={styles.group}>
        <AppText variant="sectionTitleS">
          {t('notifications.settings.permTitle')}
        </AppText>
        {granted ? (
          <Banner
            tone="success"
            message={t('notifications.settings.permOn')}
            testID="perm-on"
          />
        ) : (
          <>
            <Banner
              tone="warning"
              message={t('notifications.settings.permOff')}
              testID="perm-off"
            />
            <PrimaryButton
              title={t('notifications.settings.turnOn')}
              onPress={() => setExplain(true)}
              testID="turn-on"
            />
          </>
        )}
      </View>

      <View style={styles.group}>
        <AppText variant="sectionTitleS">
          {t('notifications.settings.prefsTitle')}
        </AppText>
        {KEYS.map(k => (
          <SettingsRow
            key={k}
            icon="bell"
            label={t(`notifications.settings.${k}`)}
            note={t(`notifications.settings.${k}Note`)}
            toggle={{
              value: prefs[k],
              onChange: v => setPrefs(p => ({ ...p, [k]: v })),
            }}
            testID={`pref-${k}`}
          />
        ))}
      </View>

      <BottomSheet
        visible={explain}
        onClose={() => setExplain(false)}
        title={t('notifications.settings.explainTitle')}
      >
        <AppText variant="body" color={colors.textMuted}>
          {t('notifications.settings.explainBody')}
        </AppText>
        <PrimaryButton
          sheet
          title={t('notifications.settings.explainAllow')}
          onPress={() => {
            setGranted(true);
            setExplain(false);
          }}
          testID="explain-allow"
        />
        <SecondaryButton
          compact
          title={t('notifications.settings.explainLater')}
          onPress={() => setExplain(false)}
        />
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({ group: { gap: 10 } });
