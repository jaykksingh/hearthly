import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  ChoiceChip,
  ConfirmDialog,
  DestructiveButton,
  PrimaryButton,
  RadioCard,
  Screen,
  SecondaryButton,
  StickyFooter,
  TopBar,
} from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { colors } from '@/shared/theme';
import type { CustomerStackParamList } from '@/types';
import {
  findRegular,
  SKIPPED_DAYS,
  START_DATE,
  SUBSTITUTE_DAYS,
  TODAY,
  WORKER_OPTIONS,
} from './data';
import {
  buildCalendar,
  formatDay,
  formatWindow,
  lastDayFor,
  pauseRange,
  shiftMonth,
  skippableDays,
  WINDOW_STARTS,
  windowFor,
  type PauseChoice,
} from './logic';

type Kind = CustomerStackParamList['RegularAction']['kind'];

const REASONS: Record<'pause' | 'worker' | 'end', string[]> = {
  pause: ['vacation', 'family', 'other'],
  worker: ['quality', 'timing', 'preference', 'other'],
  end: ['moving', 'not_needed', 'other_help', 'other'],
};

/** CUS-REG-02: skip a day, pause, change time, change worker, end service. */
export default function RegularActionScreen({
  navigation,
  route,
}: NativeStackScreenProps<CustomerStackParamList, 'RegularAction'>) {
  const { t } = useTranslation();
  const { lang } = useLang();
  const { id, kind } = route.params as { id: string; kind: Kind };
  const item = findRegular(id);
  const first = item.worker.name.split(' ')[0];

  const [day, setDay] = useState<string | null>(null);
  const [howLong, setHowLong] = useState<PauseChoice>('w1');
  const [start, setStart] = useState(item.window.start);
  const [worker, setWorker] = useState(item.worker.id);
  const [reason, setReason] = useState<string | null>(null);
  const [last, setLast] = useState<'today' | 'in3' | 'in7'>('in7');
  const [confirmEnd, setConfirmEnd] = useState(false);

  const skippable = useMemo(() => {
    const m = TODAY.slice(0, 7);
    const rules = { start: START_DATE, skips: SKIPPED_DAYS, substitutes: SUBSTITUTE_DAYS };
    return skippableDays(TODAY, [
      ...buildCalendar(m, rules, TODAY),
      ...buildCalendar(shiftMonth(m, 1), rules, TODAY),
    ]);
  }, []);

  const finish = (notice: string) =>
    navigation.popTo('RegularHelp', { id, notice });

  const reasons = (k: 'pause' | 'worker' | 'end') => (
    <View style={styles.group}>
      <AppText variant="bodySSemibold">
        {t('regular.flow.reasonLabel')}{' '}
        {k === 'pause' ? (
          <AppText variant="bodyS" color={colors.textMuted}>
            {t('common.optional')}
          </AppText>
        ) : null}
      </AppText>
      <View style={styles.wrap}>
        {REASONS[k].map(r => (
          <ChoiceChip
            key={r}
            label={t(`regular.reason.${r}`)}
            selected={reason === r}
            onPress={() => setReason(reason === r ? null : r)}
            testID={`reason-${r}`}
          />
        ))}
      </View>
    </View>
  );

  let body: React.ReactNode = null;
  let cta = '';
  let canSubmit = true;
  let submit = () => {};

  if (kind === 'skip') {
    cta = t('regular.flow.skip.confirm');
    canSubmit = !!day;
    submit = () =>
      finish(t('regular.flow.skip.done', { date: formatDay(day!, lang) }));
    body = (
      <>
        <AppText variant="body" color={colors.textMuted}>
          {t('regular.flow.skip.intro', { name: first })}
        </AppText>
        <AppText variant="bodySSemibold">{t('regular.flow.skip.pick')}</AppText>
        <View style={styles.wrap}>
          {skippable.map(d => (
            <ChoiceChip
              key={d}
              label={formatDay(d, lang)}
              selected={day === d}
              onPress={() => setDay(d)}
              testID={`skip-${d}`}
            />
          ))}
        </View>
      </>
    );
  } else if (kind === 'pause') {
    cta = t('regular.flow.pause.confirm');
    submit = () => finish(t('regular.flow.pause.done'));
    const range = pauseRange(howLong, TODAY);
    body = (
      <>
        <AppText variant="body" color={colors.textMuted}>
          {t('regular.flow.pause.intro')}
        </AppText>
        <AppText variant="bodySSemibold">{t('regular.flow.pause.howLong')}</AppText>
        <View style={styles.wrap}>
          {(['d3', 'w1', 'w2', 'open'] as const).map(c => (
            <ChoiceChip
              key={c}
              label={t(`regular.flow.pause.${c}`)}
              selected={howLong === c}
              onPress={() => setHowLong(c)}
              testID={`pause-${c}`}
            />
          ))}
        </View>
        <AppText variant="caption" color={colors.textMuted}>
          {formatDay(range.from, lang)}
          {range.until ? ` – ${formatDay(range.until, lang)}` : ''}
        </AppText>
        {reasons('pause')}
      </>
    );
  } else if (kind === 'time') {
    const w = windowFor(start);
    const shown = formatWindow(w, lang);
    cta = t('regular.flow.time.confirm');
    canSubmit = start !== item.window.start;
    submit = () =>
      finish(t('regular.flow.time.done', { start: shown.start, end: shown.end }));
    body = (
      <>
        <AppText variant="body" color={colors.textMuted}>
          {t('regular.flow.time.intro')}
        </AppText>
        {WINDOW_STARTS.map(s => {
          const f = formatWindow(windowFor(s), lang);
          return (
            <RadioCard
              key={s}
              title={`${f.start} – ${f.end}`}
              selected={start === s}
              onPress={() => setStart(s)}
              testID={`time-${s}`}
            />
          );
        })}
      </>
    );
  } else if (kind === 'worker') {
    const next = WORKER_OPTIONS.find(w => w.id === worker)!;
    cta = t('regular.flow.worker.confirm');
    canSubmit = worker !== item.worker.id;
    submit = () =>
      finish(t('regular.flow.worker.done', { name: next.name.split(' ')[0] }));
    body = (
      <>
        <AppText variant="body" color={colors.textMuted}>
          {t('regular.flow.worker.intro')}
        </AppText>
        {WORKER_OPTIONS.map(w => (
          <RadioCard
            key={w.id}
            title={`${w.name}${w.rating ? ` · ★ ${w.rating}` : ''}`}
            helper={
              w.is_current
                ? t('regular.flow.worker.current')
                : w.note
                ? lang === 'hi'
                  ? w.note.hi
                  : w.note.en
                : undefined
            }
            selected={worker === w.id}
            onPress={() => setWorker(w.id)}
            testID={`worker-${w.id}`}
          />
        ))}
        {reasons('worker')}
      </>
    );
  } else {
    cta = t('regular.flow.end.confirm');
    const lastDay = lastDayFor(last, TODAY);
    submit = () => setConfirmEnd(true);
    body = (
      <>
        <Banner tone="warning" message={t('regular.flow.end.warning')} />
        <AppText variant="bodySSemibold">{t('regular.flow.end.lastDay')}</AppText>
        <View style={styles.wrap}>
          {(['today', 'in3', 'in7'] as const).map(c => (
            <ChoiceChip
              key={c}
              label={t(`regular.flow.end.${c}`)}
              selected={last === c}
              onPress={() => setLast(c)}
              testID={`last-${c}`}
            />
          ))}
        </View>
        <AppText variant="caption" color={colors.textMuted}>
          {formatDay(lastDay, lang)}
        </AppText>
        {reasons('end')}
        <ConfirmDialog
          visible={confirmEnd}
          title={t('regular.flow.end.dialogTitle', { name: first })}
          message={t('regular.flow.end.warning')}
          keepLabel={t('regular.flow.end.keep')}
          confirmLabel={t('regular.flow.end.confirm')}
          onKeep={() => setConfirmEnd(false)}
          onConfirm={() => {
            setConfirmEnd(false);
            finish(t('regular.flow.end.done', { date: formatDay(lastDay, lang) }));
          }}
        />
      </>
    );
  }

  const footer = (
    <StickyFooter>
      {kind === 'end' ? (
        <>
          <PrimaryButton
            title={t('regular.flow.end.keep')}
            onPress={() => navigation.goBack()}
          />
          <DestructiveButton title={cta} onPress={submit} testID="action-submit" />
        </>
      ) : (
        <>
          <PrimaryButton
            title={cta}
            onPress={submit}
            disabled={!canSubmit}
            testID="action-submit"
          />
          <SecondaryButton
            compact
            title={t('common.cancel')}
            onPress={() => navigation.goBack()}
          />
        </>
      )}
    </StickyFooter>
  );

  return (
    <Screen
      scroll
      gap={14}
      testID={`regular-action-${kind}`}
      header={
        <TopBar
          onBack={() => navigation.goBack()}
          backLabel={t('common.back')}
          title={t(`regular.flow.${kind}.title`)}
        />
      }
      footer={footer}
    >
      {body}
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
