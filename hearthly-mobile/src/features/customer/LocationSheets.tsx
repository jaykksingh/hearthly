import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  AppText,
  BottomSheet,
  Icon,
  type IconName,
  PrimaryButton,
  SecondaryButton,
} from '@/shared/components';
import { colors, glyphCenterY, naturalLineHeight } from '@/shared/theme';

const REASONS: { key: string; icon: IconName }[] = [
  { key: 'customer.address.locPrompt.why1', icon: 'verified' },
  { key: 'customer.address.locPrompt.why2', icon: 'location' },
  { key: 'customer.address.locPrompt.why3', icon: 'lock' },
];

/**
 * Before the system prompt: why Hearthly asks for location. "Continue" goes on
 * to the system prompt; "Not now" keeps manual entry.
 */
export function LocationPromptSheet({
  visible,
  onContinue,
  onClose,
}: {
  visible: boolean;
  onContinue: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('customer.address.locPrompt.title')}
    >
      <View style={styles.reasons} testID="location-prompt">
        {REASONS.map(r => (
          <View key={r.key} style={styles.reason}>
            <View style={styles.reasonIcon}>
              <Icon name={r.icon} size={18} color={colors.leafText} />
            </View>
            <AppText variant="bodyS" style={styles.reasonText}>
              {t(r.key)}
            </AppText>
          </View>
        ))}
      </View>
      <PrimaryButton
        sheet
        title={t('customer.address.locPrompt.continue')}
        onPress={onContinue}
        testID="location-continue"
      />
      <SecondaryButton
        title={t('customer.address.locPrompt.notNow')}
        onPress={onClose}
        testID="location-not-now"
      />
    </BottomSheet>
  );
}

/**
 * Location was refused for good (iOS after "Don't Allow", Android after
 * "Don't ask again"): only Settings can change it.
 */
export function LocationSettingsSheet({
  visible,
  onOpenSettings,
  onClose,
}: {
  visible: boolean;
  onOpenSettings: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('customer.address.locSettings.title')}
    >
      <AppText
        variant="bodyS"
        color={colors.textMuted}
        testID="location-settings"
      >
        {t('customer.address.locSettings.body')}
      </AppText>
      <PrimaryButton
        sheet
        title={t('customer.address.locSettings.open')}
        onPress={onOpenSettings}
        testID="location-open-settings"
      />
      <SecondaryButton
        title={t('customer.address.locSettings.type')}
        onPress={onClose}
        testID="location-type-instead"
      />
    </BottomSheet>
  );
}

const ICON_BOX = 32;
const REASON_LINE = naturalLineHeight('Hind-Regular', 15);
/** Moves the text down so the middle of its first line meets the icon's. */
const REASON_SHIFT = Math.round(
  ICON_BOX / 2 - glyphCenterY('ios', 'Hind-Regular', 15, REASON_LINE, 'text'),
);

const styles = StyleSheet.create({
  reasons: { gap: 12, marginBottom: 6 },
  reason: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  reasonIcon: {
    width: ICON_BOX,
    height: ICON_BOX,
    borderRadius: ICON_BOX / 2,
    backgroundColor: colors.leafSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reasonText: {
    flex: 1,
    lineHeight: REASON_LINE,
    paddingTop: REASON_SHIFT,
  },
});
