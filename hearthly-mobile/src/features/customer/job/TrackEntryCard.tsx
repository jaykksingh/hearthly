import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText, Card, PrimaryButton } from '@/shared/components';
import { colors } from '@/shared/theme';
import type { BookingStatus } from '@/types';
import { isTrackable } from './logic';

/** Booking detail entry: follow the job once a worker is assigned. */
export default function TrackEntryCard({
  status,
  hasWorker,
  onOpen,
}: {
  status: BookingStatus;
  hasWorker: boolean;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  if (!hasWorker || !isTrackable(status)) {
    return null;
  }
  return (
    <Card style={styles.card} testID="track-entry">
      <View>
        <AppText variant="bodySemibold">{t('custJob.entry.title')}</AppText>
        <AppText variant="caption" color={colors.textMuted}>
          {t('custJob.entry.body')}
        </AppText>
      </View>
      <PrimaryButton compact title={t('custJob.entry.cta')} onPress={onOpen} testID="track-open" />
    </Card>
  );
}

const styles = StyleSheet.create({ card: { gap: 10 } });
