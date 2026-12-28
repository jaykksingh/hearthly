import React from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText, Card, Icon, ListenButton, TopBar } from '@/shared/components';
import { colors } from '@/shared/theme';
import SosButton from '../sos/SosButton';

/** TopBar with the SOS pill (and an optional ListenButton). */
export function ExecHeader({
  title,
  onBack,
  onSos,
  clipUrl,
}: {
  title: string;
  onBack: () => void;
  onSos?: () => void;
  clipUrl?: string;
}) {
  const { t } = useTranslation();
  return (
    <TopBar
      onBack={onBack}
      backLabel={t('common.back')}
      title={title}
      right={
        <View style={styles.row}>
          {clipUrl ? (
            <ListenButton
              clipUrl={clipUrl}
              accessibilityLabel={t('partnerExec.listenLabel')}
            />
          ) : null}
          {onSos ? <SosButton onPress={onSos} /> : null}
        </View>
      }
    />
  );
}

/** Customer name, short address line and a call button (48 px). */
export function CustomerCard({
  name,
  line,
  callNumber,
}: {
  name: string;
  line: string;
  callNumber: string | null;
}) {
  const { t } = useTranslation();
  return (
    <Card style={styles.customer} testID="customer-card">
      <View style={styles.flex}>
        <AppText variant="bodySemibold">{name}</AppText>
        {line ? (
          <AppText variant="caption" color={colors.textMuted}>
            {line}
          </AppText>
        ) : null}
      </View>
      {callNumber ? (
        <Pressable
          testID="call-customer"
          accessibilityRole="button"
          accessibilityLabel={t('partnerExec.callCustomer')}
          onPress={() => Linking.openURL(`tel:${callNumber}`)}
          style={styles.call}
        >
          <Icon name="call" size={20} />
        </Pressable>
      ) : null}
    </Card>
  );
}

/** Dark navy summary panel used by on-the-way and in-progress. */
export function DarkPanel({ children }: { children: React.ReactNode }) {
  return <View style={styles.dark}>{children}</View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  customer: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  call: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dark: {
    backgroundColor: colors.ink,
    borderRadius: 14,
    padding: 16,
    gap: 12,
  },
});
