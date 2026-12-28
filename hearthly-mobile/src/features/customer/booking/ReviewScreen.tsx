import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  Card,
  Icon,
  OfflineState,
  PrimaryButton,
  Screen,
  StickyFooter,
  TopBar,
} from '@/shared/components';
import { demoFlags } from '@/config/demo';
import { useLang } from '@/shared/hooks/useLang';
import { formatPaise } from '@/shared/format';
import { colors } from '@/shared/theme';
import type { CustomerStackParamList } from '@/types';
import { DEFAULT_ADDRESS, NEW_BOOKING_ID, istDate, sampleDraft } from '../data';
import { addressLine } from '../home/AddressSwitcher';
import { formatSlot } from './format';
import { addressFromParams, canConfirm, monthlyEstimate } from './logic';
import PriceBreakdown from './PriceBreakdown';
import { previewFor } from './pricing';

/** Tomorrow 10:00 IST, the sample slot this static review shows. */
const sampleStart = () =>
  new Date(`${istDate(Date.now() + 86400000)}T10:00:00+05:30`).toISOString();

/** C10: address, slot, items, price snapshot, gate approval, pay after job. */
export default function ReviewScreen({
  navigation,
  route,
}: NativeStackScreenProps<CustomerStackParamList, 'Review'>) {
  const { t } = useTranslation();
  const { lang, tx } = useLang();
  // The draft arrives in route params from Pick a time; a direct open (or the
  // demo) falls back to a sample booking.
  const draft = React.useMemo(() => {
    const d = route.params?.draft;
    if (d) {
      return {
        ...d,
        material: d.material ?? ('worker_buys_at_cost' as const),
        schedule: d.schedule ?? { type: 'slot' as const, start: sampleStart() },
      };
    }
    return {
      ...sampleDraft('fixed'),
      material: 'worker_buys_at_cost' as const,
      schedule: { type: 'slot' as const, start: sampleStart() },
    };
  }, [route.params?.draft]);
  const p = React.useMemo(() => previewFor(draft), [draft]);
  const price = p.price;
  // The chosen address comes back through params from the Addresses chooser.
  const address = addressFromParams(route.params, DEFAULT_ADDRESS);
  const confirmable = canConfirm(draft);

  const confirm = () =>
    navigation.reset({
      index: 1,
      routes: [
        { name: 'Tabs' },
        {
          name: 'Searching',
          params: { id: NEW_BOOKING_ID, justBooked: true, draft, address },
        },
      ],
    });

  let body: React.ReactNode;
  if (demoFlags.offline) {
    body = <OfflineState onRetry={() => {}} />;
  } else {
    const rate = p.price.line_items[0];
    const estimate =
      p.recurring_estimate ??
      (draft.frequency !== 'once' && rate
        ? {
            monthly_estimate_paise: monthlyEstimate(
              rate.unit_price_paise,
              draft.hours,
              draft.frequency,
              draft.pickDays,
            ),
            autopay_required: draft.frequency === 'daily',
          }
        : null);
    body = (
      <>
        <Card style={styles.block}>
          <Row
            icon="location"
            label={t('booking.review.address')}
            action={t('booking.review.change')}
            onAction={() =>
              navigation.navigate('Addresses', {
                pick: true,
                selectedId: address.id,
              })
            }
            testID="review-change-address"
          >
            <AppText variant="body">{addressLine(address)}</AppText>
          </Row>
          <Row
            icon="time"
            label={t('booking.review.when')}
            action={t('booking.review.change')}
            onAction={() => navigation.navigate('PickTime', { draft, address })}
            testID="review-change-time"
          >
            <AppText variant="body" testID="review-when">
              {p.schedule.asap
                ? t('booking.review.asap')
                : p.schedule.start
                ? formatSlot(p.schedule.start, lang)
                : '-'}
            </AppText>
          </Row>
        </Card>

        <Card style={styles.block}>
          <AppText variant="sectionTitleS">{t('booking.review.price')}</AppText>
          <PriceBreakdown price={price} />
          {estimate ? (
            <AppText
              variant="caption"
              color={colors.textMuted}
              testID="monthly-estimate"
            >
              {t('booking.cook.monthly', {
                amount: formatPaise(estimate.monthly_estimate_paise),
              })}
            </AppText>
          ) : null}
        </Card>

        {p.warnings.map(w => (
          <Banner key={w.code} tone="warning" message={tx(w.message)} />
        ))}

        <Banner
          tone="info"
          icon="lock"
          title={t('booking.review.gateTitle')}
          message={tx(p.gate.note)}
          testID="gate-note"
        />
        <Card style={styles.block}>
          <AppText variant="bodySemibold">
            {t('booking.review.payAfter')}
          </AppText>
          <AppText variant="caption" color={colors.textMuted}>
            {t('booking.review.chargedNow', {
              amount: formatPaise(p.payment.charged_now_paise),
            })}
          </AppText>
          <AppText
            variant="caption"
            color={colors.textMuted}
            testID="cancel-line"
          >
            {t('booking.review.cancelLine', {
              fee: formatPaise(p.cancellation.fee_after_assignment_paise),
            })}
          </AppText>
        </Card>
        {!canConfirm(draft) ? (
          <Banner
            tone="info"
            message={t('booking.review.recurringSoon')}
            testID="recurring-soon"
          />
        ) : null}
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
          title={t('booking.review.title')}
        />
      }
      footer={
        <StickyFooter gutter={20}>
          <PrimaryButton
            title={t('booking.review.confirm')}
            disabled={!confirmable}
            onPress={confirm}
            testID="review-confirm"
          />
        </StickyFooter>
      }
    >
      {body}
    </Screen>
  );
}

function Row({
  icon,
  label,
  children,
  action,
  onAction,
  testID,
}: {
  icon: 'location' | 'time';
  label: string;
  children: React.ReactNode;
  action?: string;
  onAction?: () => void;
  testID?: string;
}) {
  return (
    <View style={styles.row}>
      <Icon name={icon} color={colors.textMuted} />
      <View style={styles.flex}>
        <AppText variant="small" color={colors.textMuted}>
          {label}
        </AppText>
        {children}
      </View>
      {action && onAction ? (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          testID={testID}
          style={styles.change}
        >
          <AppText variant="bodySSemibold" color={colors.marigoldText}>
            {action}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: 10 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  flex: { flex: 1 },
  change: {
    minHeight: 44,
    minWidth: 44,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
});
