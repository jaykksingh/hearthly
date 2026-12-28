import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Card,
  ChoiceChip,
  PrimaryButton,
  RadioCard,
  Screen,
  Stepper,
  StickyFooter,
  TopBar,
} from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { formatPaise } from '@/shared/format';
import { colors } from '@/shared/theme';
import type { CustomerStackParamList, MaterialChoice, Service } from '@/types';
import { getCategory } from '../data';
import { formatDay } from './format';
import {
  CREW_MAX_PER_ROLE,
  crewPerDay,
  crewValid,
} from './logic';
import MediaPicker from './MediaPicker';
import NoteField from './NoteField';
import { quoteFor, slotsFor } from './pricing';
import type { MediaItem } from '@/services/bookingMedia';

/** Day rates from the category's day services (mason, then helper). */
export function crewRates(services: Service[] | undefined) {
  const day = (services ?? []).filter(s => s.unit === 'day' && s.price);
  const helper = day.find(s => s.slug.includes('helper'));
  const skilled = day.find(s => s !== helper);
  return {
    skilled: skilled?.price?.customer_paise ?? 0,
    helper: helper?.price?.customer_paise ?? 0,
    surge: skilled?.price?.surge ?? helper?.price?.surge ?? null,
  };
}

/** C14 (CUS-CREW-01..04): a mason and helpers for a day. */
export default function CrewScreen({
  navigation,
  route,
}: NativeStackScreenProps<CustomerStackParamList, 'Crew'>) {
  const { t } = useTranslation();
  const { lang, tx } = useLang();
  const slug = route.params.categorySlug;
  const cat = getCategory(slug);
  const [slots] = useState(() =>
    slotsFor({ mode: 'crew_day', category_slug: slug, days: 7 }),
  );

  const [skilled, setSkilled] = useState(1);
  const [helpers, setHelpers] = useState(0);
  const [date, setDate] = useState<string | null>(null);
  const [material, setMaterial] = useState<MaterialChoice | null>(null);
  const [notes, setNotes] = useState('');
  const [media, setMedia] = useState<MediaItem[]>([]);

  const crew = { skilled, helpers, days: 1 };
  const rates = crewRates(cat?.services);
  const start =
    slots.days.find(x => x.date === date)?.slots.find(s => s.available)
      ?.start ?? null;
  const quote = start
    ? quoteFor({ category_slug: slug, mode: 'crew_day', crew, at: start })
    : null;

  const ready = crewValid(crew) && !!start && material !== null;

  // UI-only: requesting the crew opens the (static) crew booking in progress.
  const submit = () => {
    if (!ready) {
      return;
    }
    navigation.reset({
      index: 1,
      routes: [
        { name: 'Tabs' },
        { name: 'Searching', params: { id: 'bk-new', justBooked: true } },
      ],
    });
  };

  const header = (
    <TopBar
      gutter={20}
      onBack={() => navigation.goBack()}
      backLabel={t('common.back')}
      title={t('booking.crew.title')}
      subtitle={cat ? tx(cat.name) : undefined}
    />
  );
  const perDay = crewPerDay(crew, {
    skilledPaise: rates.skilled,
    helperPaise: rates.helper,
  });
  const total = quote?.total_paise ?? null;

  return (
    <Screen
      scroll
      gap={14}
      header={header}
      footer={
        <StickyFooter gutter={20}>
          <View style={styles.totalRow}>
            <View style={styles.flex}>
              <AppText
                variant="caption"
                color={colors.textMuted}
                testID="crew-breakdown"
              >
                {t('booking.crew.breakdown', {
                  mason: formatPaise(rates.skilled),
                  count: helpers,
                  helper: formatPaise(rates.helper),
                })}
              </AppText>
              <AppText variant="price" tabular testID="crew-total">
                {total !== null ? formatPaise(total) : formatPaise(perDay)}
              </AppText>
              <AppText variant="small" color={colors.textMuted}>
                {total !== null
                  ? t('catalog.footer.includesFee')
                  : t('booking.crew.perDay')}
              </AppText>
            </View>
          </View>
          <PrimaryButton
            title={t('booking.crew.request')}
            disabled={!ready}
            onPress={submit}
            testID="crew-submit"
          />
        </StickyFooter>
      }
    >
      <Card style={styles.row}>
        <View style={styles.flex}>
          <AppText variant="bodySemibold">{t('booking.crew.mason')}</AppText>
          <AppText variant="caption" color={colors.textMuted}>
            {t('booking.crew.rate', { rate: formatPaise(rates.skilled) })}
          </AppText>
        </View>
        <Stepper
          value={skilled}
          min={1}
          max={CREW_MAX_PER_ROLE}
          onChange={setSkilled}
          labelMinus={t('booking.crew.minus', {
            name: t('booking.crew.mason'),
          })}
          labelPlus={t('booking.crew.plus', { name: t('booking.crew.mason') })}
          testID="crew-mason"
        />
      </Card>
      <Card style={styles.row}>
        <View style={styles.flex}>
          <AppText variant="bodySemibold">{t('booking.crew.helper')}</AppText>
          <AppText variant="caption" color={colors.textMuted}>
            {t('booking.crew.rate', { rate: formatPaise(rates.helper) })}
          </AppText>
        </View>
        <Stepper
          value={helpers}
          min={0}
          max={CREW_MAX_PER_ROLE}
          onChange={setHelpers}
          labelMinus={t('booking.crew.minus', {
            name: t('booking.crew.helper'),
          })}
          labelPlus={t('booking.crew.plus', { name: t('booking.crew.helper') })}
          testID="crew-helpers"
        />
      </Card>

      <AppText variant="sectionTitleS">{t('booking.crew.date')}</AppText>
      <View style={styles.chips}>
        {slots.days.map(d => (
          <ChoiceChip
            key={d.date}
            label={formatDay(d.date, lang)}
            selected={date === d.date}
            unavailable={!d.available}
            onPress={() => setDate(d.date)}
            testID={`crew-day-${d.date}`}
          />
        ))}
      </View>
      <AppText variant="caption" color={colors.textMuted}>
        {t('booking.crew.fullDay')}
      </AppText>

      <AppText variant="sectionTitleS">{t('booking.material.title')}</AppText>
      <RadioCard
        title={t('booking.material.customer')}
        helper={t('booking.material.customerHelp')}
        selected={material === 'customer_provides'}
        onPress={() => setMaterial('customer_provides')}
        testID="crew-material-customer"
      />
      <RadioCard
        title={t('booking.material.crewWorker')}
        helper={t('booking.material.crewWorkerHelp')}
        selected={material === 'worker_buys_at_cost'}
        onPress={() => setMaterial('worker_buys_at_cost')}
        testID="crew-material-worker"
      />

      <NoteField
        label={t('booking.summary.notes')}
        optionalLabel={t('common.optional')}
        value={notes}
        onChangeText={setNotes}
      />
      <MediaPicker media={media} onChange={setMedia} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  totalRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
