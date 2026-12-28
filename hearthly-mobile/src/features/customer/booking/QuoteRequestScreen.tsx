import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Card,
  ChoiceChip,
  FilterChip,
  PrimaryButton,
  RadioCard,
  Screen,
  StickyFooter,
  TextField,
  TopBar,
} from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { formatPaise } from '@/shared/format';
import { colors } from '@/shared/theme';
import type { CustomerStackParamList, QuoteScope } from '@/types';
import { SITE_VISIT_PAISE, getCategory } from '../data';
import { formatDay } from './format';
import MediaPicker from './MediaPicker';
import NoteField from './NoteField';
import { slotsFor } from './pricing';
import type { MediaItem } from '@/services/bookingMedia';

const SCOPES: QuoteScope[] = [
  'one_wall',
  'one_room',
  'full_flat_2bhk',
  'other',
];
export const MAX_VISIT_DAYS = 4;

/** C15 (CUS-QUOTE-01/02): the painter quote request. */
export default function QuoteRequestScreen({
  navigation,
  route,
}: NativeStackScreenProps<CustomerStackParamList, 'QuoteRequest'>) {
  const { t } = useTranslation();
  const { lang, tx } = useLang();
  const slug = route.params.categorySlug;
  const cat = getCategory(slug);
  const [days] = useState(() => slotsFor({ mode: 'quote', days: 14 }));

  // Scope, putty and paint buyer are for painting; any other quote category
  // (an electrician quote) just describes the job.
  const painter = slug === 'painter';
  const [scope, setScope] = useState<QuoteScope | null>(painter ? null : 'other');
  const [description, setDescription] = useState('');
  const [sqft, setSqft] = useState('');
  const [putty, setPutty] = useState(false);
  const [buyer, setBuyer] = useState<'customer' | 'painter_at_cost'>(
    'painter_at_cost',
  );
  const [visit, setVisit] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [media, setMedia] = useState<MediaItem[]>([]);

  const sqftNum = sqft.trim() ? parseInt(sqft, 10) : undefined;
  const sqftBad =
    sqft.trim() !== '' && !(sqftNum && sqftNum >= 1 && sqftNum <= 20000);
  const valid =
    !!scope &&
    visit.length >= 1 &&
    !sqftBad &&
    (scope !== 'other' || description.trim().length > 0);

  const feePaise = SITE_VISIT_PAISE;

  const toggleDay = (d: string) =>
    setVisit(v =>
      v.includes(d)
        ? v.filter(x => x !== d)
        : v.length >= MAX_VISIT_DAYS
        ? v
        : [...v, d].sort(),
    );

  // UI-only: submitting shows the (static) quote request in the booking detail.
  const submit = () => {
    if (!valid) {
      return;
    }
    navigation.reset({
      index: 1,
      routes: [
        { name: 'Tabs' },
        { name: 'BookingDetail', params: { id: 'bk-3', justBooked: true } },
      ],
    });
  };

  const header = (
    <TopBar
      gutter={20}
      onBack={() => navigation.goBack()}
      backLabel={t('common.back')}
      title={t('booking.quote.title')}
      subtitle={cat ? tx(cat.name) : undefined}
    />
  );

  return (
    <Screen
      scroll
      gap={14}
      header={header}
      footer={
        <StickyFooter gutter={20}>
          <PrimaryButton
            title={t('booking.quote.submit')}
            disabled={!valid}
            onPress={submit}
            testID="quote-submit"
          />
        </StickyFooter>
      }
    >
      {painter ? (
        <>
      <AppText variant="sectionTitleS">{t('booking.quote.scope')}</AppText>
      {SCOPES.map(s => (
        <RadioCard
          key={s}
          title={t(`booking.quote.scopes.${s}`)}
          selected={scope === s}
          onPress={() => setScope(s)}
          testID={`scope-${s}`}
        />
      ))}
        </>
      ) : null}
      {scope === 'other' ? (
        <NoteField
          label={t('booking.quote.describe')}
          value={description}
          onChangeText={setDescription}
          maxLength={500}
          testID="quote-describe"
        />
      ) : null}
      {painter ? (
        <>
      <TextField
        label={t('booking.quote.sqft')}
        optionalLabel={t('common.optional')}
        value={sqft}
        onChangeText={v => setSqft(v.replace(/\D/g, '').slice(0, 5))}
        keyboardType="number-pad"
        error={sqftBad ? t('booking.quote.sqftBad') : null}
        testID="quote-sqft"
      />

      <AppText variant="bodySSemibold">{t('booking.quote.putty')}</AppText>
      <View style={styles.chips}>
        <ChoiceChip
          label={t('booking.yes')}
          selected={putty}
          onPress={() => setPutty(true)}
        />
        <ChoiceChip
          label={t('booking.no')}
          selected={!putty}
          onPress={() => setPutty(false)}
        />
      </View>

      <AppText variant="bodySSemibold">{t('booking.quote.paintBuyer')}</AppText>
      <RadioCard
        title={t('booking.quote.buyer.customer')}
        selected={buyer === 'customer'}
        onPress={() => setBuyer('customer')}
      />
      <RadioCard
        title={t('booking.quote.buyer.painter_at_cost')}
        helper={t('booking.quote.buyer.painterHelp')}
        selected={buyer === 'painter_at_cost'}
        onPress={() => setBuyer('painter_at_cost')}
      />

        </>
      ) : null}

      <AppText variant="sectionTitleS">{t('booking.quote.visitDays')}</AppText>
      <AppText variant="caption" color={colors.textMuted}>
        {t('booking.quote.visitDaysHelp', { max: MAX_VISIT_DAYS })}
      </AppText>
      <View style={styles.chips}>
        {days.days.map(d => (
          <FilterChip
            key={d.date}
            label={formatDay(d.date, lang)}
            selected={visit.includes(d.date)}
            onPress={() => d.available && toggleDay(d.date)}
            testID={`visit-${d.date}`}
          />
        ))}
      </View>

      <NoteField
        label={t('booking.summary.notes')}
        optionalLabel={t('common.optional')}
        value={notes}
        onChangeText={setNotes}
      />
      <MediaPicker media={media} onChange={setMedia} />

      <Card style={styles.fee} testID="site-visit-fee">
        <AppText variant="bodySemibold">{t('booking.quote.feeTitle')}</AppText>
        <AppText variant="price" tabular>
          {formatPaise(feePaise)}
        </AppText>
        <AppText variant="caption" color={colors.textMuted}>
          {t('booking.quote.feeCredit')}
        </AppText>
        <AppText variant="caption" color={colors.textMuted}>
          {t('booking.quote.payAfter')}
        </AppText>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fee: { gap: 4 },
});
