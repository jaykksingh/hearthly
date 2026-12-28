import React, { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  Card,
  Icon,
  PrimaryButton,
  Screen,
  SecondaryButton,
  StickyFooter,
  TextField,
} from '@/shared/components';
import { formatPaise } from '@/shared/format';
import { colors } from '@/shared/theme';
import type { PartnerStackParamList } from '@/types';
import { partnerClip } from '../clips';
import { ExecHeader } from './ExecParts';
import { billTotal, parseRupees, validateBill, type DraftLine } from './logic';
import { PhotoTile } from '../MediaTile';
import { CameraDeniedError, captureReceipt } from './receipt';

type Props = NativeStackScreenProps<PartnerStackParamList, 'MaterialBill'>;

/** P13 / PAR-JOB-04: photo of the shop bill, lines, total, send. */
export default function MaterialBillScreen({ route, navigation }: Props) {
  const { assignmentId } = route.params;
  const { t } = useTranslation();
  const [uri, setUri] = useState<string | null>(null);
  const [lines, setLines] = useState<DraftLine[]>([{ name: '', amount: '' }]);
  const [tried, setTried] = useState(false);
  const [camera, setCamera] = useState<'none' | 'denied' | 'failed'>('none');

  const v = validateBill(lines, uri);
  const total = billTotal(
    lines.flatMap(l => {
      const a = parseRupees(l.amount);
      return a ? [{ name: l.name, amount_paise: a }] : [];
    }),
  );

  const shoot = async () => {
    setCamera('none');
    try {
      const u = await captureReceipt();
      if (u) {
        setUri(u);
      }
    } catch (e) {
      setCamera(e instanceof CameraDeniedError ? 'denied' : 'failed');
    }
  };
  const edit = (i: number, patch: Partial<DraftLine>) =>
    setLines(ls => ls.map((l, k) => (k === i ? { ...l, ...patch } : l)));

  const send = () => {
    setTried(true);
    if (!v.ok || !uri) {
      return;
    }
    const now = Date.now();
    navigation.navigate('JobInProgress', {
      assignmentId,
      sentBill: {
        id: `bill-${now}`,
        lines: v.lines,
        receipt_uri: uri,
        sent_at: now,
      },
    });
  };

  const reason = tried && !v.ok ? v.reason : null;

  return (
    <Screen
      scroll
      header={
        <ExecHeader
          title={t('partnerExec.bill.title')}
          onBack={() => navigation.goBack()}
          clipUrl={partnerClip('partner_material_bill')}
        />
      }
      footer={
        <StickyFooter>
          <PrimaryButton
            variant="partner"
            title={t('partnerExec.bill.send')}
            onPress={send}
            testID="send-bill"
          />
        </StickyFooter>
      }
    >
      <View style={styles.gap}>
        <PhotoTile
          uri={uri}
          height={190}
          label={t('partnerExec.bill.photoLabel')}
          testID="bill-photo"
        />
        <SecondaryButton
          title={t(uri ? 'partnerExec.bill.retake' : 'partnerExec.bill.take')}
          onPress={shoot}
          testID="take-photo"
        />
        {camera === 'denied' ? (
          <Banner
            tone="warning"
            message={t('partnerExec.bill.cameraDenied')}
            action={
              <SecondaryButton
                compact
                title={t('partnerExec.bill.openSettings')}
                onPress={() => Linking.openSettings()}
              />
            }
          />
        ) : null}
        {camera === 'failed' ? (
          <Banner tone="danger" message={t('partnerExec.bill.cameraFailed')} />
        ) : null}
        {reason === 'photo' ? (
          <AppText variant="captionSemibold" color={colors.roseText}>
            {t('partnerExec.bill.needPhoto')}
          </AppText>
        ) : null}
      </View>

      <Card style={styles.gap}>
        <AppText variant="eyebrow" color={colors.textMuted}>
          {t('partnerExec.bill.list')}
        </AppText>
        {lines.map((l, i) => (
          <View key={i} style={styles.line}>
            <View style={styles.flex}>
              <TextField
                dense
                value={l.name}
                onChangeText={name => edit(i, { name })}
                placeholder={t('partnerExec.bill.itemName')}
                testID={`bill-name-${i}`}
              />
            </View>
            <View style={styles.amount}>
              <TextField
                dense
                value={l.amount}
                keyboardType="decimal-pad"
                onChangeText={amount => edit(i, { amount })}
                placeholder="₹"
                testID={`bill-amount-${i}`}
              />
            </View>
            {lines.length > 1 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('partnerExec.bill.remove')}
                onPress={() => setLines(ls => ls.filter((_, k) => k !== i))}
                style={styles.remove}
              >
                <Icon name="trash" size={20} />
              </Pressable>
            ) : null}
          </View>
        ))}
        {reason === 'lines' || reason === 'line' ? (
          <AppText variant="captionSemibold" color={colors.roseText}>
            {t(
              reason === 'lines'
                ? 'partnerExec.bill.needLines'
                : 'partnerExec.bill.badLine',
            )}
          </AppText>
        ) : null}
        <SecondaryButton
          compact
          title={t('partnerExec.bill.addLine')}
          onPress={() => setLines(ls => [...ls, { name: '', amount: '' }])}
          testID="add-line"
        />
        <View style={styles.total}>
          <AppText variant="bodyLBold">{t('partnerExec.bill.total')}</AppText>
          <AppText
            variant="displayL"
            color={colors.leafText}
            tabular
            testID="bill-total"
          >
            {formatPaise(total)}
          </AppText>
        </View>
      </Card>

      <Banner
        tone="warning"
        icon="time"
        title={t('partnerExec.bill.waitTitle')}
        message={t('partnerExec.bill.waitBody')}
      />
      <AppText variant="caption" color={colors.textMuted}>
        {t('partnerExec.bill.atCost')}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { gap: 10 },
  photo: {
    height: 190,
    borderRadius: 14,
    backgroundColor: colors.indigoSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  amount: { width: 96 },
  remove: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  total: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
