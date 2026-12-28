import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors } from '@/shared/theme';
import { fonts } from '@/shared/theme/typography';

/**
 * PAR-SAF-01: the SOS pill. Rose, white 14/700, 44 high. The label stays
 * "SOS" in both languages; the accessibility label is localised.
 */
export default function SosButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Pressable
      testID="sos-button"
      accessibilityRole="button"
      accessibilityLabel={t('partnerExec.sos.pillLabel')}
      onPress={onPress}
      style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
    >
      <Text style={styles.label}>SOS</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    height: 44,
    minWidth: 44,
    borderRadius: 22,
    paddingHorizontal: 14,
    backgroundColor: colors.rose,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { backgroundColor: colors.roseText },
  label: { color: colors.white, fontSize: 14, fontFamily: fonts.body.bold },
});
