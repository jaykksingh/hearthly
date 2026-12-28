import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  AppText,
  Banner,
  BottomSheet,
  PrimaryButton,
  SecondaryButton,
  TextField,
} from '@/shared/components';
import { formatPaise } from '@/shared/format';
import { colors, radius } from '@/shared/theme';
import type { PayMethod, UpiApp } from '../job/types';
import { UPI_APPS, isValidUpiId, payErrorKey } from './logic';

type Phase = 'choose' | 'waiting' | 'failed';

/**
 * UPI app chooser and UPI ID entry. A mock flow: no real UPI intent is fired;
 * "waiting" stands in for the hand-off to the chosen app.
 */
export default function UpiSheet({
  visible,
  mode,
  amountPaise,
  onClose,
  onPay,
}: {
  visible: boolean;
  mode: 'apps' | 'id';
  amountPaise: number;
  onClose: () => void;
  onPay: (m: PayMethod) => Promise<void>;
}) {
  const { t } = useTranslation();
  const [phase, setPhase] = useState<Phase>('choose');
  const [vpa, setVpa] = useState('');
  const [touched, setTouched] = useState(false);
  const [app, setApp] = useState<UpiApp | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const invalid = touched && !isValidUpiId(vpa);

  const run = async (m: PayMethod) => {
    setPhase('waiting');
    setErr(null);
    try {
      await onPay(m);
      setPhase('choose');
    } catch (e) {
      setErr(payErrorKey(e));
      setPhase('failed');
    }
  };
  const appName = (a: UpiApp) =>
    a === 'other' ? t('custJob.pay.otherApp') : UPI_APPS.find(x => x.id === a)!.name;

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      dismissable={phase !== 'waiting'}
      title={t(mode === 'apps' ? 'custJob.pay.chooseApp' : 'custJob.pay.enterId')}
    >
      {phase === 'waiting' ? (
        <View style={styles.waiting} testID="upi-waiting">
          <AppText variant="bodySemibold" align="center">
            {t('custJob.pay.waiting', {
              app: app ? appName(app) : t('custJob.pay.upiId'),
            })}
          </AppText>
          <AppText variant="caption" color={colors.textMuted} align="center">
            {t('custJob.pay.waitingHint', { amount: formatPaise(amountPaise) })}
          </AppText>
        </View>
      ) : (
        <>
          {phase === 'failed' ? (
            <Banner
              tone="danger"
              message={t(`custJob.pay.err.${err ?? 'generic'}`)}
              testID="pay-error"
            />
          ) : null}
          {mode === 'apps' ? (
            UPI_APPS.map(a => (
              <Pressable
                key={a.id}
                accessibilityRole="button"
                accessibilityLabel={appName(a.id)}
                onPress={() => {
                  setApp(a.id);
                  run({ type: 'upi_app', app: a.id });
                }}
                style={styles.app}
                testID={`upi-app-${a.id}`}
              >
                <View style={styles.badge}>
                  <AppText variant="bodyLBold">{appName(a.id).slice(0, 1)}</AppText>
                </View>
                <AppText variant="bodySemibold" style={styles.flex}>
                  {appName(a.id)}
                </AppText>
              </Pressable>
            ))
          ) : (
            <>
              <TextField
                label={t('custJob.pay.upiId')}
                helper={t('custJob.pay.upiHelper')}
                placeholder="name@bank"
                value={vpa}
                onChangeText={v => {
                  setVpa(v);
                  setTouched(true);
                }}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                error={invalid ? t('custJob.pay.err.upiInvalid') : null}
                testID="upi-id"
              />
              <PrimaryButton
                sheet
                title={t('custJob.pay.payAmount', { amount: formatPaise(amountPaise) })}
                disabled={!isValidUpiId(vpa)}
                onPress={() => {
                  setApp(null);
                  run({ type: 'upi_id', vpa: vpa.trim() });
                }}
                testID="upi-id-pay"
              />
            </>
          )}
          <SecondaryButton title={t('common.cancel')} onPress={onClose} />
        </>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  waiting: { gap: 8, paddingVertical: 24 },
  app: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  badge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.indigoSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
