import React, { useEffect, useRef, useState } from 'react';
import { Linking, Share, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  Card,
  ConfirmDialog,
  Icon,
  PrimaryButton,
  Screen,
  SecondaryButton,
  TopBar,
  ListenButton,
} from '@/shared/components';
import { formatPaise, formatTime } from '@/shared/format';
import { localizeProper } from '@/shared/format';
import { useLang } from '@/shared/hooks/useLang';
import { colors } from '@/shared/theme';
import type { PartnerStackParamList } from '@/types';
import { partnerClip } from '../clips';
import { mapsLink } from '../execution/logic';
import { DEMO, SAMPLE_JOB } from '../execution/data';
import type { SosAlert } from '../execution/types';

type Props = NativeStackScreenProps<PartnerStackParamList, 'Sos'>;
type Phase = 'idle' | 'confirm' | 'sending' | 'sent';

/** P24 / PAR-SAF-02: call 112, alert the team, share location; alert sent. */
export default function SosScreen({ route, navigation }: Props) {
  const assignmentId = route.params?.assignmentId;
  const { t } = useTranslation();
  const { lang, tx } = useLang();
  const [phase, setPhase] = useState<Phase>('idle');
  const [alert, setAlert] = useState<SosAlert | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const job = assignmentId ? SAMPLE_JOB : null;

  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current);
      }
    },
    [],
  );

  const call112 = () => Linking.openURL('tel:112');

  // UI only: no alert leaves the phone; show the "sent" state after a moment.
  const send = () => {
    setPhase('sending');
    timer.current = setTimeout(() => {
      setAlert({
        id: 'sample-sos',
        ref: 'SOS-1001',
        state: 'sent',
        sent_at: new Date().toISOString(),
      });
      setPhase('sent');
    }, DEMO.sosSendMs);
  };

  const shareFamily = () =>
    Share.share({
      message: t('partnerExec.sos.shareMessage', {
        url: mapsLink(SAMPLE_JOB.lat, SAMPLE_JOB.lng),
      }),
    }).catch(() => {});

  const header = (
    <TopBar
      onBack={() => navigation.goBack()}
      backLabel={t('common.back')}
      right={
        <ListenButton
          clipUrl={partnerClip('partner_sos')}
          accessibilityLabel={t('partnerExec.listenLabel')}
        />
      }
    />
  );

  if (phase === 'sent' && alert) {
    return (
      <Screen scroll header={header} testID="sos-sent">
        <View style={styles.sent}>
          <View style={styles.tick}>
            <Icon name="done" size={36} color={colors.white} strokeWidth={3} />
          </View>
          <AppText variant="pageTitle" align="center">
            {t('partnerExec.sos.sentTitle')}
          </AppText>
          <AppText variant="bodyL" color={colors.textMuted} align="center">
            {t('partnerExec.sos.sentBody')}
          </AppText>
          <AppText variant="bodySemibold" tabular testID="sos-ref">
            {t('partnerExec.sos.ref', {
              ref: alert.ref,
              time: formatTime(alert.sent_at, lang),
            })}
          </AppText>
        </View>
        <Banner tone="danger" message={t('partnerExec.sos.inDanger')} />
        <PrimaryButton
          variant="partner"
          title={t('partnerExec.sos.call112')}
          onPress={call112}
        />
        <SecondaryButton
          title={t('partnerExec.sos.done')}
          onPress={() => navigation.goBack()}
          testID="sos-done"
        />
      </Screen>
    );
  }

  const a = job
    ? [
        job.society,
        `${job.tower}, ${job.flat}`,
        `${job.area}, ${job.city}`,
      ].map(l => localizeProper(l, lang))
    : [];
  return (
    <Screen scroll header={header} testID="sos-screen">
      <View style={styles.gap}>
        <AppText variant="heroQuestion">{t('partnerExec.sos.heading')}</AppText>
        <AppText variant="bodyL" color={colors.textMuted}>
          {t('partnerExec.sos.sub')}
        </AppText>
      </View>

      <PrimaryButton
        title={t('partnerExec.sos.call112')}
        onPress={call112}
        style={styles.call}
        testID="sos-call"
      />
      <SecondaryButton
        title={t('partnerExec.sos.tellTeam')}
        onPress={() => setPhase('confirm')}
        loading={phase === 'sending'}
        testID="sos-tell-team"
      />
      <SecondaryButton
        title={t('partnerExec.sos.shareFamily')}
        onPress={shareFamily}
        testID="sos-share"
      />

      {job ? (
        <Card style={styles.gap} testID="sos-job">
          <AppText variant="eyebrow" color={colors.textMuted}>
            {t('partnerExec.sos.currentJob')}
          </AppText>
          <AppText variant="bodyLBold">
            {tx(job.title)} · {formatPaise(job.payout_paise)}
          </AppText>
          <AppText variant="bodyS" color={colors.textMuted}>
            {[tx(job.customer), ...a].join('\n')}
          </AppText>
        </Card>
      ) : null}

      <Banner tone="success" message={t('partnerExec.sos.reassure')} />

      <ConfirmDialog
        visible={phase === 'confirm'}
        title={t('partnerExec.sos.confirmTitle')}
        message={t('partnerExec.sos.confirmBody')}
        keepLabel={t('partnerExec.sos.cancel')}
        confirmLabel={t('partnerExec.sos.confirmSend')}
        onKeep={() => setPhase('idle')}
        onConfirm={send}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 6 },
  call: { backgroundColor: colors.rose, height: 96 },
  sent: { alignItems: 'center', gap: 12, paddingVertical: 16 },
  tick: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.leaf,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
