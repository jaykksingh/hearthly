import React, { useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  Card,
  ConfirmDialog,
  DestructiveButton,
  OfflineState,
  Screen,
  SecondaryButton,
  TopBar,
} from '@/shared/components';
import { demoFlags } from '@/config/demo';
import { useLang } from '@/shared/hooks/useLang';
import { formatDate } from '@/shared/format';
import { colors, radius, type } from '@/shared/theme';
import type { CustomerStackParamList, DeletionRequest } from '@/types';
import { RETAINED_NOTICE, sampleDeletionRequest } from '../data';

/** Open means pending or processing; done and cancelled start fresh. */
export const isOpenRequest = (r: DeletionRequest | null) =>
  !!r && (r.status === 'pending' || r.status === 'processing');

/** CUS-ACC-05: ask for deletion, see it pending, cancel while pending. */
export default function DeleteAccountScreen({
  navigation,
}: NativeStackScreenProps<CustomerStackParamList, 'DeleteAccount'>) {
  const { t } = useTranslation();
  const { lang, tx } = useLang();
  const online = !demoFlags.offline;
  // UI-only: the request lives in local state, nothing is sent anywhere.
  const [req, setReq] = useState<DeletionRequest | null>(null);
  const [reason, setReason] = useState('');
  const [confirming, setConfirming] = useState(false);

  const open = isOpenRequest(req);
  const notice = tx(req?.retained_notice ?? RETAINED_NOTICE);

  const send = () => {
    setReq(sampleDeletionRequest());
    setConfirming(false);
  };
  const cancel = () => setReq(null);

  let body: React.ReactNode;
  if (!online && !req) {
    body = <OfflineState onRetry={() => {}} />;
  } else if (open && req) {
    body = (
      <>
        <Banner
          tone="info"
          title={t('customer.deletion.pendingTitle')}
          message={
            req.status === 'pending'
              ? t('customer.deletion.pendingBody', {
                  date: formatDate(req.created_at, lang),
                })
              : t('customer.deletion.processingBody')
          }
          testID="deletion-pending"
        />
        <RetainedCard text={notice} />
        {req.status === 'pending' ? (
          <SecondaryButton
            title={t('customer.deletion.cancel')}
            disabled={!online}
            onPress={cancel}
          />
        ) : null}
      </>
    );
  } else {
    body = (
      <>
        <AppText variant="body" color={colors.textMuted}>
          {t('customer.deletion.intro')}
        </AppText>
        <RetainedCard text={notice} />
        <AppText variant="bodySSemibold">
          {t('customer.deletion.reasonLabel')}
        </AppText>
        <TextInput
          accessibilityLabel={t('customer.deletion.reasonLabel')}
          placeholderTextColor={colors.textMuted}
          multiline
          value={reason}
          onChangeText={setReason}
          style={styles.input}
        />
        {!online ? (
          <Banner tone="neutral" message={t('offline.needsInternet')} />
        ) : null}
        <DestructiveButton
          title={t('customer.deletion.request')}
          disabled={!online}
          onPress={() => setConfirming(true)}
        />
      </>
    );
  }

  return (
    <Screen
      scroll
      gap={14}
      header={
        <TopBar
          gutter={20}
          onBack={() => navigation.goBack()}
          backLabel={t('common.back')}
          title={t('customer.deletion.title')}
        />
      }
    >
      {body}
      <ConfirmDialog
        visible={confirming}
        title={t('customer.deletion.confirmTitle')}
        message={t('customer.deletion.confirmMessage')}
        keepLabel={t('customer.deletion.keep')}
        confirmLabel={t('customer.deletion.confirm')}
        onKeep={() => setConfirming(false)}
        onConfirm={send}
      />
    </Screen>
  );
}

function RetainedCard({ text }: { text: string }) {
  const { t } = useTranslation();
  return (
    <Card style={styles.card} testID="retained-notice">
      <AppText variant="bodySSemibold">
        {t('customer.deletion.retainedTitle')}
      </AppText>
      <AppText variant="body" color={colors.textMuted}>
        {text}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 6 },
  input: {
    minHeight: 80,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: type.body.family,
    fontSize: type.body.size,
    lineHeight: 24,
    color: colors.ink,
  },
});
