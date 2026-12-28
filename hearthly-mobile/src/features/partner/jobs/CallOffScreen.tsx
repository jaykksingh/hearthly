import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  DestructiveButton,
  EmptyState,
  PrimaryButton,
  RadioCard,
  Screen,
  StickyFooter,
  TextField,
  TopBar,
} from '@/shared/components';
import type { PartnerStackParamList } from '@/types';
import { isLateCallOff } from './logic';
import { findJob } from '../data';
import type { CallOffReason } from '../types';

type Props = NativeStackScreenProps<PartnerStackParamList, 'CallOff'>;

const REASONS: CallOffReason[] = [
  'sick',
  'family_emergency',
  'travel_problem',
  'other',
];

/** P16: pick a reason, see the warning (stronger when late), send. */
export default function CallOffScreen({ route, navigation }: Props) {
  const { assignmentId } = route.params;
  const { t } = useTranslation();
  const job = findJob(assignmentId);
  const [reason, setReason] = useState<CallOffReason | null>(null);
  const [note, setNote] = useState('');
  const [sent, setSent] = useState<{ late: boolean } | null>(null);

  const back = () => navigation.goBack();
  const header = (
    <TopBar
      onBack={sent ? undefined : back}
      backLabel={t('common.back')}
      title={t('partnerJobs.callOff.title')}
    />
  );

  if (sent) {
    return (
      <Screen header={header}>
        <View style={styles.center}>
          <EmptyState
            icon="success"
            message={`${t('partnerJobs.callOff.sentTitle')}\n${t(
              'partnerJobs.callOff.sentBody',
            )}${sent.late ? `\n${t('partnerJobs.callOff.sentLate')}` : ''}`}
            actionLabel={t('partnerJobs.callOff.done')}
            onAction={() => navigation.popTo('JobDetail', { assignmentId })}
          />
        </View>
      </Screen>
    );
  }
  const late = isLateCallOff(job.slot.start, Date.now());

  const send = () => {
    if (!reason) {
      return;
    }
    setSent({ late });
  };

  return (
    <Screen
      scroll
      header={header}
      footer={
        <StickyFooter>
          <DestructiveButton
            title={t('partnerJobs.callOff.send')}
            onPress={send}
            disabled={!reason}
            testID="calloff-send"
          />
          <PrimaryButton
            variant="partner"
            title={t('partnerJobs.callOff.keep')}
            onPress={back}
          />
        </StickyFooter>
      }
    >
      <AppText variant="sectionTitle">
        {t('partnerJobs.callOff.question')}
      </AppText>
      {REASONS.map(r => (
        <RadioCard
          key={r}
          partner
          title={t(`partnerJobs.callOff.reasons.${r}`)}
          selected={reason === r}
          onPress={() => setReason(r)}
          testID={`reason-${r}`}
        />
      ))}
      <TextField
        partner
        label={t('partnerJobs.callOff.noteLabel')}
        optionalLabel={t('common.optional')}
        placeholder={t('partnerJobs.callOff.notePlaceholder')}
        value={note}
        onChangeText={setNote}
        maxLength={300}
        multiline
      />
      <Banner
        tone={late ? 'danger' : 'warning'}
        message={t(
          late
            ? 'partnerJobs.callOff.lateWarning'
            : 'partnerJobs.callOff.warning',
        )}
        testID="calloff-warning"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center' },
});
