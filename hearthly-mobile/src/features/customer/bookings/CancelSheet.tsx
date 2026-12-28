import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  AppText,
  Banner,
  BottomSheet,
  DestructiveButton,
  PrimaryButton,
  RadioCard,
} from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { formatPaise } from '@/shared/format';
import { colors } from '@/shared/theme';
import type { Booking } from '@/types';
import { canceledCopy } from '../data';
import { NOTE_MAX, cancelView } from '../booking/logic';
import NoteField from '../booking/NoteField';

/**
 * C27: free cancel before assignment; after assignment the fee is shown and
 * Keep booking is the primary action. The fee comes from the booking's
 * cancel policy.
 */
export default function CancelSheet({
  booking,
  visible,
  onClose,
  onCanceled,
}: {
  booking: Booking;
  visible: boolean;
  onClose: () => void;
  onCanceled: (b: Booking) => void;
}) {
  const { t } = useTranslation();
  const { tx } = useLang();
  const [reason, setReason] = useState<string | null>(null);
  const [note, setNote] = useState('');

  const p = booking.cancel_policy;
  const view = p ? cancelView(p) : null;

  const cancel = () => {
    if (reason) {
      onCanceled(canceledCopy(booking, reason));
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('booking.cancel.title')}
    >
      {!p || !view ? null : (
        <View style={styles.body}>
          <Banner
            tone={view.kind === 'free' ? 'success' : 'warning'}
            title={
              view.kind === 'free'
                ? t('booking.cancel.free')
                : t('booking.cancel.fee', {
                    amount: formatPaise(view.feePaise),
                  })
            }
            message={tx(p.message)}
            testID={view.kind === 'free' ? 'cancel-free' : 'cancel-fee'}
          />
          <AppText variant="bodySSemibold">{t('booking.cancel.why')}</AppText>
          {p.reasons.map(r => (
            <RadioCard
              key={r.code}
              title={tx(r.label)}
              selected={reason === r.code}
              onPress={() => setReason(r.code)}
              testID={`reason-${r.code}`}
            />
          ))}
          {reason === 'other' ? (
            <NoteField
              label={t('booking.cancel.note')}
              optionalLabel={t('common.optional')}
              value={note}
              onChangeText={setNote}
              maxLength={NOTE_MAX}
            />
          ) : null}
          <PrimaryButton
            sheet
            title={t('booking.cancel.keep')}
            onPress={onClose}
            testID="cancel-keep"
          />
          <DestructiveButton
            title={
              view.kind === 'free'
                ? t('booking.cancel.confirm')
                : t('booking.cancel.confirmFee', {
                    amount: formatPaise(view.feePaise),
                  })
            }
            disabled={!reason}
            onPress={cancel}
            testID="cancel-confirm"
          />
        </View>
      )}
      <AppText variant="small" color={colors.textMuted}>
        {t('booking.cancel.noCharge')}
      </AppText>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({ body: { gap: 10 } });
