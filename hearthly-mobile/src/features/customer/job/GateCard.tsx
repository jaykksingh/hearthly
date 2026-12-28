import React from 'react';
import { Linking, Share, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText, PrimaryButton } from '@/shared/components';
import { colors, radius } from '@/shared/theme';
import { useLang } from '@/shared/hooks/useLang';
import type { Text2 } from '@/types';
import { gatePassMessage } from './data';
import { whatsappUrl } from './logic';

/** Shares text with WhatsApp when installed, otherwise the system sheet. */
export async function shareToWhatsApp(message: string) {
  try {
    await Linking.openURL(whatsappUrl(message));
  } catch {
    try {
      await Share.share({ message });
    } catch {
      // The user closed the sheet.
    }
  }
}

/** CUS-TRACK-04: the 4-digit gate pass and the WhatsApp share button. */
export default function GateCard({
  workerName,
  code,
  note,
  shareLabel,
}: {
  workerName: string;
  code: string;
  note: Text2;
  shareLabel?: string;
}) {
  const { t } = useTranslation();
  const { tx } = useLang();
  const [busy, setBusy] = React.useState(false);
  const share = async () => {
    setBusy(true);
    try {
      await shareToWhatsApp(gatePassMessage(workerName));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={styles.card} testID="gate-pass">
      <View style={styles.head}>
        <AppText variant="eyebrow" color={colors.onDarkMarigold}>
          {t('custJob.gate.title')}
        </AppText>
        <AppText variant="caption" color={colors.onDarkMuted} style={styles.note}>
          {tx(note)}
        </AppText>
      </View>
      <View
        accessible
        accessibilityLabel={t('custJob.gate.codeLabel', {
          code: code.split('').join(' '),
        })}
        style={styles.digits}
      >
        {code.split('').map((d, i) => (
          <View key={i} style={styles.digit}>
            <AppText variant="heroQuestion" color={colors.white} tabular>
              {d}
            </AppText>
          </View>
        ))}
      </View>
      <PrimaryButton
        sheet
        title={shareLabel ?? t('custJob.gate.share')}
        loading={busy}
        onPress={share}
        testID="share-gate-pass"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.ink,
    borderRadius: radius.card,
    padding: 16,
    gap: 12,
  },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  note: { flexShrink: 1, textAlign: 'right' },
  digits: { flexDirection: 'row', gap: 10 },
  digit: {
    flex: 1,
    height: 52,
    borderRadius: radius.sm,
    backgroundColor: colors.darkSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
