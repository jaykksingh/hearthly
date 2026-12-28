import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText, Banner, Card, SecondaryButton } from '@/shared/components';
import { colors } from '@/shared/theme';
import { advanceJob, callOffJob } from './data';
import type { JobTracking } from './types';

/** Demo control: moves the job along, or makes the worker call off. */
export default function DevControls({
  job,
  onChange,
}: {
  job: JobTracking;
  onChange: (j: JobTracking) => void;
}) {
  const { t } = useTranslation();
  const [msg, setMsg] = useState<string | null>(null);
  const next = () => {
    const r = advanceJob(job, Date.now());
    setMsg(r.blocked ? t('custJob.dev.billPending') : null);
    onChange(r.job);
  };
  const canCallOff =
    (job.stage === 'on_the_way' || job.stage === 'arrived') && !job.call_off;
  return (
    <Card style={styles.card} testID="dev-controls">
      <AppText variant="eyebrow" color={colors.textMuted}>
        {t('custJob.dev.title')}
      </AppText>
      <View style={styles.row}>
        <SecondaryButton compact title={t('custJob.dev.next')} onPress={next} style={styles.flex} testID="dev-advance" />
        {canCallOff ? (
          <SecondaryButton
            compact
            title={t('custJob.dev.callOff')}
            onPress={() => onChange(callOffJob(job, Date.now()))}
            style={styles.flex}
            testID="dev-calloff"
          />
        ) : null}
      </View>
      {msg ? <Banner tone="warning" message={msg} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10, borderStyle: 'dashed' },
  row: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
});
