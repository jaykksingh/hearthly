import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';
import { AppText, Avatar, Card, SecondaryButton, StatusPill } from '@/shared/components';
import { colors } from '@/shared/theme';
import type { JobWorker } from './types';

/** Mock call/message: the real masked call arrives with the telephony API. */
export const useMaskedContact = () => {
  const { t } = useTranslation();
  return (kind: 'call' | 'message') =>
    Alert.alert(
      t(kind === 'call' ? 'custJob.track.call' : 'custJob.track.message'),
      t('custJob.track.maskedNote'),
    );
};

/** Worker card: avatar, rating, verification badges, masked Call/Message. */
export default function WorkerSummary({ worker }: { worker: JobWorker }) {
  const { t } = useTranslation();
  const contact = useMaskedContact();
  return (
    <Card style={styles.card} testID="worker-summary">
      <View style={styles.row}>
        <Avatar name={worker.name} size={52} />
        <View style={styles.flex}>
          <AppText variant="bodyLBold">{worker.name}</AppText>
          <AppText variant="caption" color={colors.textMuted}>
            {t(`booking.trade.${worker.trade}`, { defaultValue: worker.trade })}
            {' · '}
            {t('custJob.track.years', { count: worker.years_experience })}
          </AppText>
          {worker.rating ? (
            <AppText variant="caption">
              {`★ ${worker.rating.toFixed(1)} `}
              <AppText variant="caption" color={colors.textMuted}>
                {`· ${t('custJob.track.jobsDone', { count: worker.jobs_done })}`}
              </AppText>
            </AppText>
          ) : null}
        </View>
      </View>
      <View style={styles.pills}>
        {worker.verified.aadhaar ? (
          <StatusPill tone="success" icon="verified" label={t('custJob.track.aadhaar')} />
        ) : null}
        {worker.verified.police ? (
          <StatusPill tone="success" icon="verified" label={t('custJob.track.police')} />
        ) : null}
      </View>
      <View style={styles.actions}>
        <SecondaryButton
          icon="call"
          title={t('custJob.track.call')}
          onPress={() => contact('call')}
          style={styles.flex}
          testID="call-worker"
        />
        <SecondaryButton
          icon="help"
          title={t('custJob.track.message')}
          onPress={() => contact('message')}
          style={styles.flex}
          testID="message-worker"
        />
      </View>
      <AppText variant="small" color={colors.textMuted}>
        {t('custJob.track.privacy')}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  flex: { flex: 1 },
  pills: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  actions: { flexDirection: 'row', gap: 10 },
});
