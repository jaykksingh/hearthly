import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Card,
  ChoiceChip,
  FilterChip,
  OfflineState,
  PrimaryButton,
  Screen,
  StatusPill,
  Stepper,
  StickyFooter,
  TopBar,
} from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { formatPaise } from '@/shared/format';
import { demoFlags } from '@/config/demo';
import { colors } from '@/shared/theme';
import type {
  CookPreferences,
  CustomerStackParamList,
  Frequency,
} from '@/types';
import { getCategory } from '../data';
import type { Draft } from '../types';
import NoteField from './NoteField';
import {
  COOK_HOURS_MAX,
  COOK_HOURS_MIN,
  monthlyEstimate,
  visitsPerMonth,
} from './logic';

const FREQUENCIES: Frequency[] = ['once', 'daily', 'weekdays', 'pick_days'];
const CUISINES = ['north_indian', 'south_indian', 'mixed'] as const;
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];

/** C13: cook by time. Hours, how often, preferences; then pick a time. */
export default function BookCookScreen({
  navigation,
  route,
}: NativeStackScreenProps<CustomerStackParamList, 'BookCook'>) {
  const { t } = useTranslation();
  const { tx } = useLang();
  const slug = route.params.categorySlug;
  const cat = getCategory(slug);
  const svc = cat?.services?.find(s => s.mode === 'by_time' && s.price);
  const [draft, setDraft] = useState<Draft>(() => ({
    mode: 'by_time',
    categorySlug: cat?.slug,
    categoryName: cat?.name,
    service: svc && {
      id: svc.id,
      name: svc.name,
      min: Math.max(COOK_HOURS_MIN, svc.min_qty),
      max: Math.min(COOK_HOURS_MAX, svc.max_qty),
    },
    hours: Math.max(COOK_HOURS_MIN, svc?.min_qty ?? 1),
    items: [],
    frequency: 'once',
    pickDays: [],
    preferences: {},
    material: null,
    notes: '',
    media: [],
    schedule: null,
  }));
  const update = (patch: Partial<Draft>) => setDraft(d => ({ ...d, ...patch }));

  const prefs = draft.preferences;
  const setPref = (patch: CookPreferences) =>
    update({ preferences: { ...prefs, ...patch } });
  const rate = svc?.price?.customer_paise ?? 0;
  const visits = visitsPerMonth(draft.frequency, draft.pickDays);
  const needDays =
    draft.frequency === 'pick_days' && draft.pickDays.length === 0;

  const header = (
    <TopBar
      gutter={20}
      onBack={() => navigation.goBack()}
      backLabel={t('common.back')}
      title={t('booking.cook.title')}
    />
  );

  if (demoFlags.offline || !cat || !svc || !draft.service) {
    return (
      <Screen header={header}>
        <OfflineState onRetry={() => {}} />
      </Screen>
    );
  }

  return (
    <Screen
      scroll
      gap={14}
      header={header}
      footer={
        <StickyFooter gutter={20}>
          <View style={styles.totalRow}>
            <View style={styles.flex}>
              <AppText variant="price" tabular testID="cook-total">
                {formatPaise(rate * draft.hours)}
              </AppText>
              <AppText variant="small" color={colors.textMuted}>
                {t('booking.cook.perVisit', {
                  rate: formatPaise(rate),
                  hours: draft.hours,
                })}
              </AppText>
              {draft.frequency !== 'once' && visits > 0 ? (
                <AppText variant="smallSemibold" testID="cook-monthly">
                  {t('booking.cook.monthly', {
                    amount: formatPaise(
                      monthlyEstimate(
                        rate,
                        draft.hours,
                        draft.frequency,
                        draft.pickDays,
                      ),
                    ),
                  })}
                </AppText>
              ) : null}
            </View>
            <PrimaryButton
              compact
              title={t('booking.summary.pickTime')}
              disabled={needDays}
              onPress={() =>
                navigation.navigate('PickTime', {
                  draft,
                  address: route.params.address,
                })
              }
              style={styles.cta}
              testID="cook-continue"
            />
          </View>
        </StickyFooter>
      }
    >
      <Card style={styles.row}>
        <View style={styles.flex}>
          <AppText variant="bodySemibold">{tx(svc.name)}</AppText>
          {svc.price?.surge ? (
            <StatusPill
              tone="warning"
              dense
              label={tx(svc.price.surge.label)}
            />
          ) : null}
        </View>
        <Stepper
          value={draft.hours}
          min={draft.service.min}
          max={draft.service.max}
          onChange={hours => update({ hours })}
          labelMinus={t('catalog.stepper.minus', {
            name: t('catalog.byTime.hours'),
          })}
          labelPlus={t('catalog.stepper.plus', {
            name: t('catalog.byTime.hours'),
          })}
          testID="cook-hours"
        />
      </Card>

      <AppText variant="sectionTitleS">{t('booking.cook.frequency')}</AppText>
      <View style={styles.chips}>
        {FREQUENCIES.map(f => (
          <ChoiceChip
            key={f}
            label={t(`booking.cook.freq.${f}`)}
            selected={draft.frequency === f}
            onPress={() => update({ frequency: f })}
            testID={`freq-${f}`}
          />
        ))}
      </View>
      {draft.frequency === 'pick_days' ? (
        <View style={styles.chips}>
          {WEEKDAYS.map(d => (
            <FilterChip
              key={d}
              label={t(`booking.cook.day.${d}`)}
              selected={draft.pickDays.includes(d)}
              onPress={() =>
                update({
                  pickDays: draft.pickDays.includes(d)
                    ? draft.pickDays.filter(x => x !== d)
                    : [...draft.pickDays, d].sort(),
                })
              }
              testID={`pickday-${d}`}
            />
          ))}
        </View>
      ) : null}
      {draft.frequency !== 'once' ? (
        <AppText variant="caption" color={colors.textMuted}>
          {t('booking.cook.recurringNote')}
        </AppText>
      ) : null}

      <AppText variant="sectionTitleS">{t('booking.cook.preferences')}</AppText>
      <View style={styles.chips}>
        <FilterChip
          label={t('booking.cook.pref.vegetarian_kitchen')}
          selected={!!prefs.vegetarian_kitchen}
          onPress={() =>
            setPref({ vegetarian_kitchen: !prefs.vegetarian_kitchen })
          }
        />
        <FilterChip
          label={t('booking.cook.pref.female_cook')}
          selected={!!prefs.female_cook}
          onPress={() => setPref({ female_cook: !prefs.female_cook })}
        />
        <FilterChip
          label={t('booking.cook.pref.no_onion_garlic')}
          selected={!!prefs.no_onion_garlic}
          onPress={() => setPref({ no_onion_garlic: !prefs.no_onion_garlic })}
        />
      </View>
      <AppText variant="bodySSemibold">{t('booking.cook.cuisine')}</AppText>
      <View style={styles.chips}>
        {CUISINES.map(c => (
          <ChoiceChip
            key={c}
            label={t(`booking.cook.cuisines.${c}`)}
            selected={prefs.cuisine === c}
            onPress={() =>
              setPref({ cuisine: prefs.cuisine === c ? undefined : c })
            }
          />
        ))}
      </View>
      <NoteField
        label={t('booking.summary.notes')}
        optionalLabel={t('common.optional')}
        value={draft.notes}
        onChangeText={notes => update({ notes })}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  totalRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cta: { minWidth: 140 },
});
