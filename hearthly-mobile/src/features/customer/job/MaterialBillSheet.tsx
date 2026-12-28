import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  AppText,
  Banner,
  BottomSheet,
  DestructiveButton,
  PrimaryButton,
  SecondaryButton,
} from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { formatPaise } from '@/shared/format';
import { colors, radius } from '@/shared/theme';
import PhotoTile from '../PhotoTile';
import type { MaterialBill } from './types';

type Action = 'approve' | 'reject' | 'question';

/**
 * CUS-TRACK-03: the material bill. Cannot be dismissed without an answer:
 * Approve, Reject or Ask a question.
 */
export default function MaterialBillSheet({
  visible,
  bill,
  workerFirstName,
  onAnswer,
}: {
  visible: boolean;
  bill: MaterialBill;
  workerFirstName: string;
  onAnswer: (a: Action) => Promise<void>;
}) {
  const { t } = useTranslation();
  const { tx } = useLang();
  const [busy, setBusy] = useState<Action | null>(null);
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(false);
  const answer = async (a: Action) => {
    setBusy(a);
    setFailed(false);
    try {
      await onAnswer(a);
    } catch {
      setFailed(true);
    } finally {
      setBusy(null);
    }
  };
  return (
    <BottomSheet
      visible={visible}
      dismissable={false}
      onClose={() => {}}
      title={t('custJob.bill.title', { name: workerFirstName })}
    >
      <PhotoTile
        fill
        label={t('custJob.bill.photoZoom')}
        caption={t('custJob.bill.photoZoom')}
        onPress={() => setZoom(true)}
        testID="bill-photo"
      />
      <View style={styles.lines}>
        {bill.items.map((i, k) => (
          <View key={k} style={styles.line}>
            <AppText variant="body">{tx(i.name)}</AppText>
            <AppText variant="bodySemibold" tabular>
              {formatPaise(i.amount_paise)}
            </AppText>
          </View>
        ))}
        <View style={styles.rule} />
        <View style={styles.line}>
          <AppText variant="bodySemibold">{t('custJob.bill.total')}</AppText>
          <AppText variant="price" tabular testID="bill-total">
            {formatPaise(bill.total_paise)}
          </AppText>
        </View>
      </View>
      <Banner tone="success" icon="verified" message={t('custJob.bill.atCost')} />
      {failed ? (
        <Banner tone="danger" message={t('custJob.bill.failed')} testID="bill-failed" />
      ) : null}
      <PrimaryButton
        sheet
        title={t('custJob.bill.approve', { amount: formatPaise(bill.total_paise) })}
        loading={busy === 'approve'}
        disabled={!!busy}
        onPress={() => answer('approve')}
        testID="bill-approve"
      />
      <SecondaryButton
        title={t('custJob.bill.ask', { name: workerFirstName })}
        loading={busy === 'question'}
        disabled={!!busy}
        onPress={() => answer('question')}
        testID="bill-ask"
      />
      <DestructiveButton
        title={t('custJob.bill.reject')}
        disabled={!!busy}
        onPress={() => answer('reject')}
        testID="bill-reject"
      />
      <Modal visible={zoom} transparent animationType="fade" onRequestClose={() => setZoom(false)}>
        <Pressable style={styles.zoom} onPress={() => setZoom(false)} accessibilityLabel={t('custJob.bill.close')}>
          <View style={styles.zoomPhoto}>
            <AppText variant="bodySemibold" color={colors.textMuted}>
              {t('custJob.bill.photo')}
            </AppText>
          </View>
        </Pressable>
      </Modal>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  photo: {
    height: 170,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.indigoSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoTag: { backgroundColor: colors.white, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  lines: { gap: 8 },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  rule: { height: 1, backgroundColor: colors.border },
  zoom: { flex: 1, backgroundColor: colors.scrim, alignItems: 'center', justifyContent: 'center', padding: 16 },
  zoomPhoto: {
    width: '100%',
    aspectRatio: 0.8,
    borderRadius: radius.card,
    backgroundColor: colors.indigoSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
