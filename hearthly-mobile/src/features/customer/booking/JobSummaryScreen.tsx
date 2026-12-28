import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Card,
  PrimaryButton,
  RadioCard,
  Screen,
  StatusPill,
  Stepper,
  StickyFooter,
  TopBar,
} from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { formatPaise } from '@/shared/format';
import { colors } from '@/shared/theme';
import type { CustomerStackParamList, MaterialChoice } from '@/types';
import { buildFixedQuote } from '../catalog/logic';
import type { Draft } from '../types';
import { draftFromParams } from './logic';
import { quoteFor } from './pricing';
import MediaPicker from './MediaPicker';
import NoteField from './NoteField';

/** C08: what the customer picked, notes, photos, voice note, who buys material. */
export default function JobSummaryScreen({
  navigation,
  route,
}: NativeStackScreenProps<CustomerStackParamList, 'JobSummary'>) {
  const { t } = useTranslation();
  const { tx } = useLang();
  // The rate card picks arrive in route params; edits stay local and travel on.
  const [draft, setDraft] = useState(() =>
    draftFromParams(route.params, 'fixed'),
  );
  const update = (patch: Partial<Draft>) => setDraft(d => ({ ...d, ...patch }));
  const fixed = draft.mode === 'fixed';

  const request = fixed
    ? buildFixedQuote(
        draft.categorySlug ?? '',
        Object.fromEntries(draft.items.map(i => [i.service_id, i.qty])),
      )
    : null;
  const quote = request ? quoteFor(request) : null;
  const loading = false;
  const error = false;

  const count = fixed
    ? draft.items.reduce((n, i) => n + i.qty, 0)
    : draft.hours;
  const needsMaterial = fixed;
  const ready = count > 0 && (!needsMaterial || draft.material !== null);

  const setQty = (id: string, qty: number) =>
    update({
      items: draft.items.map(i => (i.service_id === id ? { ...i, qty } : i)),
    });
  const materials: { value: MaterialChoice; title: string; helper: string }[] =
    [
      {
        value: 'customer_provides',
        title: t('booking.material.customer'),
        helper: t('booking.material.customerHelp'),
      },
      {
        value: 'worker_buys_at_cost',
        title: t('booking.material.worker'),
        helper: t('booking.material.workerHelp'),
      },
    ];

  return (
    <Screen
      scroll
      gap={14}
      header={
        <TopBar
          gutter={20}
          onBack={() => navigation.goBack()}
          backLabel={t('common.back')}
          title={t('booking.summary.title')}
          subtitle={draft.categoryName ? tx(draft.categoryName) : undefined}
        />
      }
      footer={
        <StickyFooter gutter={20}>
          <View style={styles.totalRow}>
            <View style={styles.flex}>
              {loading ? (
                <AppText variant="body" color={colors.textMuted}>
                  {t('catalog.footer.loading')}
                </AppText>
              ) : error || !quote ? (
                <AppText variant="caption" color={colors.textMuted}>
                  {error
                    ? t('catalog.footer.error')
                    : t('booking.summary.priceAtReview')}
                </AppText>
              ) : (
                <>
                  <AppText variant="price" tabular testID="summary-total">
                    {formatPaise(quote.total_paise)}
                  </AppText>
                  <AppText variant="small" color={colors.textMuted}>
                    {t('catalog.footer.includesFee')}
                  </AppText>
                </>
              )}
              {quote?.surge ? (
                <StatusPill
                  tone="warning"
                  dense
                  label={tx(quote.surge.label)}
                />
              ) : null}
            </View>
            <PrimaryButton
              compact
              title={t('booking.summary.pickTime')}
              disabled={!ready}
              onPress={() =>
                navigation.navigate('PickTime', {
                  draft,
                  address: route.params?.address,
                })
              }
              style={styles.cta}
              testID="summary-continue"
            />
          </View>
        </StickyFooter>
      }
    >
      <AppText variant="sectionTitleS">{t('booking.summary.yourJob')}</AppText>
      {fixed ? (
        draft.items.map(i => (
          <Card key={i.service_id} style={styles.row}>
            <AppText variant="bodySemibold" style={styles.flex}>
              {tx(i.name)}
            </AppText>
            <Stepper
              value={i.qty}
              min={0}
              max={i.max}
              onChange={n => setQty(i.service_id, n)}
              labelMinus={t('catalog.stepper.minus', { name: tx(i.name) })}
              labelPlus={t('catalog.stepper.plus', { name: tx(i.name) })}
              testID={`summary-stepper-${i.service_id}`}
            />
          </Card>
        ))
      ) : draft.service ? (
        <Card style={styles.row}>
          <AppText variant="bodySemibold" style={styles.flex}>
            {tx(draft.service.name)}
          </AppText>
          <Stepper
            value={draft.hours}
            min={draft.service.min}
            max={draft.service.max}
            onChange={n => update({ hours: n })}
            labelMinus={t('catalog.stepper.minus', {
              name: t('catalog.byTime.hours'),
            })}
            labelPlus={t('catalog.stepper.plus', {
              name: t('catalog.byTime.hours'),
            })}
            testID="summary-hours"
          />
        </Card>
      ) : null}
      {fixed && count === 0 ? (
        <AppText variant="caption" color={colors.roseText}>
          {t('booking.summary.empty')}
        </AppText>
      ) : null}

      {needsMaterial ? (
        <>
          <AppText variant="sectionTitleS">
            {t('booking.material.title')}
          </AppText>
          {materials.map(m => (
            <RadioCard
              key={m.value}
              title={m.title}
              helper={m.helper}
              selected={draft.material === m.value}
              onPress={() => update({ material: m.value })}
              testID={`material-${m.value}`}
            />
          ))}
        </>
      ) : null}

      <AppText variant="sectionTitleS">{t('booking.summary.details')}</AppText>
      <NoteField
        label={t('booking.summary.notes')}
        optionalLabel={t('common.optional')}
        helper={t('booking.summary.notesHelp')}
        value={draft.notes}
        onChangeText={notes => update({ notes })}
        testID="summary-notes"
      />
      <MediaPicker media={draft.media} onChange={media => update({ media })} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  totalRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cta: { minWidth: 140 },
});
