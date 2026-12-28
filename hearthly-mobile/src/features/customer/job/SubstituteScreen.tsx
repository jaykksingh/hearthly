import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  Card,
  ConfirmDialog,
  EmptyState,
  Screen,
  SecondaryButton,
  StatusPill,
  TopBar,
  WorkerCard,
} from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { formatTime } from '@/shared/format';
import { colors } from '@/shared/theme';
import type { CustomerStackParamList } from '@/types';
import GateCard from './GateCard';
import { DEMO_CALL_OFF_AT, GATE_CODE, IMRAN, RAMESH, callOffAt } from './data';

type Props = NativeStackScreenProps<CustomerStackParamList, 'JobSubstitute'>;

/** C28 (CUS-REG-04/05): substitute arranged notice and guarantee message. */
export default function SubstituteScreen({ navigation, route }: Props) {
  const { t } = useTranslation();
  const { lang, tx } = useLang();
  const [skipped, setSkipped] = useState(route.params.state === 'skipped');
  const [arranged, setArranged] = useState(route.params.state === 'arranged');
  const [confirm, setConfirm] = useState(false);
  const none = route.params.state === undefined;
  const searching = !none && !arranged && !skipped;
  // A searching call-off turns into an arranged substitute after a moment.
  useEffect(() => {
    if (!searching) {
      return;
    }
    const timer = setTimeout(() => setArranged(true), 4000);
    return () => clearTimeout(timer);
  }, [searching]);
  const back = () =>
    navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Tabs');
  const header = (
    <TopBar gutter={20} onBack={back} backLabel={t('common.back')} title={t('custJob.sub.title')} />
  );
  const c = none ? null : callOffAt(DEMO_CALL_OFF_AT, arranged);
  const view = skipped ? 'skipped' : c ? c.state : 'none';
  if (view === 'none' || !c) {
    return (
      <Screen header={header}>
        <EmptyState message={t('custJob.sub.none')} actionLabel={t('common.back')} onAction={back} />
      </Screen>
    );
  }
  const first = RAMESH.name.split(' ')[0];
  const sub = c.substitute ?? { worker: IMRAN, arriving_at: '' };
  const skip = () => {
    setConfirm(false);
    setSkipped(true);
  };
  return (
    <Screen scroll gap={14} header={header} testID="substitute-screen">
      <View>
        <AppText variant="sectionTitle">
          {t('custJob.sub.cantCome', { name: first })}
        </AppText>
        <AppText variant="body" color={colors.textMuted}>
          {view === 'skipped'
            ? t('custJob.sub.skippedBody')
            : view === 'arranged'
            ? t('custJob.sub.toldAt', { time: formatTime(c.called_off_at, lang) })
            : t('custJob.sub.searchingBody')}
        </AppText>
      </View>

      {view === 'searching' ? (
        <Banner tone="warning" icon="time" message={t('custJob.sub.searching')} testID="sub-searching" />
      ) : null}
      {view === 'skipped' ? (
        <Banner tone="neutral" message={t('custJob.calloff.skipped')} testID="sub-skipped" />
      ) : null}

      {sub && view === 'arranged' ? (
        <>
          <WorkerCard
            avatarSize={52}
            name={sub.worker.name}
            meta={`${t(`booking.trade.${sub.worker.trade}`, { defaultValue: sub.worker.trade })} · ★ ${sub.worker.rating?.toFixed(1)} · ${t('custJob.track.jobsDone', { count: sub.worker.jobs_done })}`}
            status={{
              tone: 'success',
              label: t('custJob.sub.arriving', { time: formatTime(sub.arriving_at, lang) }),
            }}
          />
          <View style={styles.pills}>
            <StatusPill tone="success" icon="verified" label={t('custJob.track.aadhaar')} />
            <StatusPill tone="success" icon="verified" label={t('custJob.track.police')} />
          </View>
          <Banner tone="success" message={t('custJob.sub.guarantee')} testID="sub-guarantee" />
        </>
      ) : null}

      <Card style={styles.events}>
        <AppText variant="eyebrow" color={colors.textMuted}>
          {t('custJob.sub.happened')}
        </AppText>
        {c.events.map((e, i) => (
          <View key={i} style={styles.event}>
            <AppText variant="smallSemibold" color={colors.textMuted} tabular style={styles.time}>
              {formatTime(e.at, lang)}
            </AppText>
            <AppText variant="body" style={styles.flex}>
              {tx(e.label)}
            </AppText>
          </View>
        ))}
        {sub && view === 'arranged' ? (
          <View style={styles.event}>
            <AppText variant="smallSemibold" color={colors.textMuted} tabular style={styles.time}>
              {formatTime(sub.arriving_at, lang)}
            </AppText>
            <AppText variant="body" style={styles.flex}>
              {t('custJob.sub.expected')}
            </AppText>
          </View>
        ) : null}
      </Card>

      {sub && view === 'arranged' ? (
        <GateCard
          workerName={sub.worker.name}
          code={GATE_CODE}
          note={{ en: 'Show this code at the gate', hi: 'गेट पर यह कोड दिखाएँ' }}
          shareLabel={t('custJob.sub.shareWith', { name: sub.worker.name.split(' ')[0] })}
        />
      ) : null}
      {view !== 'skipped' && c.can_skip ? (
        <SecondaryButton
          title={t('custJob.sub.skip')}
          onPress={() => setConfirm(true)}
          testID="skip-today"
        />
      ) : null}
      <ConfirmDialog
        visible={confirm}
        title={t('custJob.sub.skipTitle')}
        message={t('custJob.sub.skipBody')}
        keepLabel={t('custJob.sub.keep')}
        confirmLabel={t('custJob.sub.skipConfirm')}
        onKeep={() => setConfirm(false)}
        onConfirm={skip}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pills: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  events: { gap: 12 },
  event: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  time: { width: 64 },
});
