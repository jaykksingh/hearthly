import React, { useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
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
  StatusPill,
  StickyFooter,
} from '@/shared/components';
import { formatPaise, formatTime } from '@/shared/format';
import { localizeProper } from '@/shared/format';
import { useLang } from '@/shared/hooks/useLang';
import { colors } from '@/shared/theme';
import type { PartnerStackParamList } from '@/types';
import { CustomerCard, DarkPanel, ExecHeader } from './ExecParts';
import { CHECKLIST, DEMO, SAMPLE_JOB as job } from './data';
import { useTick } from './hooks';
import {
  amountDue,
  approvedMaterial,
  billOutcome,
  billTotal,
  checklistProgress,
  elapsedMinutes,
  splitMinutes,
} from './logic';
import type { BillStatus, ChecklistItem, MaterialBill } from './types';

type Props = NativeStackScreenProps<PartnerStackParamList, 'JobInProgress'>;

const billTone = (s: BillStatus) =>
  s === 'approved' ? 'success' : s === 'question' ? 'danger' : 'warning';

/** P12 / PAR-JOB-03: timer, checklist, bills and "Job done". */
export default function InProgressScreen({ route, navigation }: Props) {
  const { assignmentId, sentBill } = route.params;
  const { t } = useTranslation();
  const { lang, tx } = useLang();
  const now = useTick(30000);
  const startedAt = useRef(route.params.startedAt ?? Date.now()).current;
  const [checklist, setChecklist] = useState<ChecklistItem[]>(CHECKLIST);
  const [bills, setBills] = useState<MaterialBill[]>([]);
  const [confirm, setConfirm] = useState(false);
  const seen = useRef<Set<string>>(new Set());
  const name = tx(job.customer);

  // A bill arrives from the material bill screen as a route param. Demo: the
  // customer answers after a few seconds (a big bill gets a question).
  useEffect(() => {
    if (!sentBill || seen.current.has(sentBill.id)) {
      return;
    }
    seen.current.add(sentBill.id);
    const total = billTotal(sentBill.lines);
    setBills(b => [
      ...b,
      {
        id: sentBill.id,
        lines: sentBill.lines,
        total_paise: total,
        receipt_photo: sentBill.receipt_uri,
        status: 'pending',
        customer_note: null,
        submitted_at: sentBill.sent_at,
      },
    ]);
    const timer = setTimeout(() => {
      const outcome = billOutcome(total, DEMO.questionBillPaise);
      setBills(b =>
        b.map(x =>
          x.id === sentBill.id
            ? {
                ...x,
                status: outcome,
                customer_note:
                  outcome === 'question'
                    ? t('partnerExec.bill.questionNote', { name })
                    : null,
              }
            : x,
        ),
      );
    }, DEMO.billApprovalMs);
    return () => clearTimeout(timer);
  }, [sentBill, name, t]);

  const toggle = (id: string) =>
    setChecklist(cs =>
      cs.map(c => (c.id === id ? { ...c, done: !c.done } : c)),
    );

  const finish = () => {
    setConfirm(false);
    navigation.replace('JobDone', {
      assignmentId,
      materialPaise: approvedMaterial(bills),
    });
  };

  const header = (
    <ExecHeader
      title={tx(job.title)}
      onBack={() => navigation.goBack()}
      onSos={() => navigation.navigate('Sos', { assignmentId })}
    />
  );

  const mins = elapsedMinutes(startedAt, now);
  const { hours, minutes } = splitMinutes(mins);
  const prog = checklistProgress(checklist);
  const question = bills.find(b => b.status === 'question');
  const material = approvedMaterial(bills);
  const time = (ms: number) => formatTime(ms, lang);

  return (
    <Screen
      scroll
      header={header}
      footer={
        <StickyFooter>
          <PrimaryButton
            variant="partner"
            title={t('partnerExec.inProgress.finish')}
            onPress={() => (prog.complete ? finish() : setConfirm(true))}
            testID="finish-button"
          />
          <AppText variant="small" color={colors.textMuted} align="center">
            {t('partnerExec.inProgress.due', {
              total: formatPaise(
                amountDue({ work_paise: job.payout_paise, bills }),
              ),
              work: formatPaise(job.payout_paise),
              material: formatPaise(material),
            })}
          </AppText>
        </StickyFooter>
      }
    >
      <DarkPanel>
        <View style={styles.between}>
          <View>
            <AppText variant="caption" color={colors.onDarkMuted}>
              {t('partnerExec.inProgress.running')}
            </AppText>
            <AppText
              variant="displayL"
              color={colors.white}
              tabular
              testID="timer"
            >
              {hours > 0
                ? t('partnerExec.hoursMinutes', { h: hours, m: minutes })
                : t('partnerExec.minutes', { n: minutes })}
            </AppText>
          </View>
          <View style={styles.end}>
            <AppText variant="price" color={colors.onDarkMarigold} tabular>
              {formatPaise(job.payout_paise)}
            </AppText>
            <AppText variant="small" color={colors.onDarkMuted}>
              {t('partnerExec.inProgress.fixedPrice')}
            </AppText>
          </View>
        </View>
      </DarkPanel>

      <CustomerCard
        name={name}
        line={localizeProper(`${job.tower}, ${job.flat}`, lang)}
        callNumber={job.customer_call_number}
      />

      <Card style={styles.card}>
        <Step
          done
          label={t('partnerExec.inProgress.arrived')}
          at={time(startedAt - 2 * 60000)}
        />
        <Step
          done
          label={t('partnerExec.inProgress.started')}
          at={time(startedAt)}
        />
        <Step label={t('partnerExec.inProgress.finishing')} />
      </Card>

      <Card style={styles.card} testID="checklist">
        <View style={styles.between}>
          <AppText variant="bodySemibold">
            {t('partnerExec.inProgress.checklist')}
          </AppText>
          <AppText variant="caption" color={colors.textMuted} tabular>
            {prog.done}/{prog.total}
          </AppText>
        </View>
        {checklist.map(c => (
          <Pressable
            key={c.id}
            testID={`check-${c.id}`}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: c.done }}
            onPress={() => toggle(c.id)}
            style={styles.checkRow}
          >
            <View style={[styles.box, c.done && styles.boxOn]}>
              {c.done ? (
                <Icon name="done" size={16} color={colors.white} />
              ) : null}
            </View>
            <AppText variant="body" style={styles.flex}>
              {tx(c.label)}
            </AppText>
          </Pressable>
        ))}
      </Card>

      <Card style={styles.card} testID="bills">
        <AppText variant="bodySemibold">
          {t('partnerExec.inProgress.bills')}
        </AppText>
        {bills.length === 0 ? (
          <AppText variant="caption" color={colors.textMuted}>
            {t('partnerExec.inProgress.noBills')}
          </AppText>
        ) : null}
        {bills.map(b => (
          <BillRow key={b.id} bill={b} />
        ))}
        {question ? (
          <Banner
            tone="danger"
            testID="bill-question"
            title={t('partnerExec.bill.question')}
            message={question.customer_note ?? ''}
          />
        ) : null}
        <Pressable
          testID="add-bill"
          accessibilityRole="button"
          onPress={() => navigation.navigate('MaterialBill', { assignmentId })}
          style={styles.dashed}
        >
          <Icon name="photo" size={20} />
          <AppText variant="bodySemibold">
            {t(
              bills.length > 0
                ? 'partnerExec.inProgress.addAnother'
                : 'partnerExec.inProgress.addBill',
            )}
          </AppText>
        </Pressable>
      </Card>

      <ConfirmDialog
        visible={confirm}
        title={t('partnerExec.inProgress.confirmTitle')}
        message={t('partnerExec.inProgress.confirmBody', {
          n: prog.total - prog.done,
        })}
        keepLabel={t('partnerExec.inProgress.keepWorking')}
        confirmLabel={t('partnerExec.inProgress.finishAnyway')}
        onKeep={() => setConfirm(false)}
        onConfirm={finish}
      />
    </Screen>
  );
}

function Step({
  label,
  at,
  done,
}: {
  label: string;
  at?: string;
  done?: boolean;
}) {
  return (
    <View style={styles.stepRow}>
      <View style={[styles.dot, done ? styles.dotDone : styles.dotNext]}>
        {done ? <Icon name="done" size={16} color={colors.white} /> : null}
      </View>
      <AppText variant={done ? 'body' : 'bodySemibold'} style={styles.flex}>
        {label}
      </AppText>
      {at ? (
        <AppText variant="caption" color={colors.textMuted} tabular>
          {at}
        </AppText>
      ) : null}
    </View>
  );
}

export function BillRow({ bill }: { bill: MaterialBill }) {
  const { t } = useTranslation();
  return (
    <View style={styles.billRow}>
      {bill.receipt_photo ? (
        <Image source={{ uri: bill.receipt_photo }} style={styles.thumb} />
      ) : (
        <View style={styles.thumb} />
      )}
      <View style={styles.flex}>
        <AppText variant="bodyS" numberOfLines={2}>
          {bill.lines.map(l => l.name).join(', ')}
        </AppText>
        <StatusPill
          dense
          tone={billTone(bill.status)}
          label={t(`partnerExec.bill.status.${bill.status}`)}
        />
      </View>
      <AppText variant="bodyLBold" tabular>
        {formatPaise(bill.total_paise)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: 10 },
  between: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  end: { alignItems: 'flex-end' },
  checkRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  box: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: colors.leaf, borderColor: colors.leaf },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotDone: { backgroundColor: colors.leaf },
  dotNext: {
    borderWidth: 2,
    borderColor: colors.marigold,
    backgroundColor: colors.marigoldSoft,
  },
  billRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: 8,
    backgroundColor: colors.indigoSoft,
  },
  dashed: {
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.textMuted,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
