import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  ChoiceChip,
  PrimaryButton,
  RadioCard,
  Screen,
  StickyFooter,
  TopBar,
} from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { formatTime } from '@/shared/format';
import { colors } from '@/shared/theme';
import type { CustomerStackParamList, Schedule, SlotsQuery } from '@/types';
import { getBooking, sampleDraft } from '../data';
import { formatDay, formatSlot } from './format';
import { groupByPeriod, hoursOf } from './logic';
import { slotsFor } from './pricing';

/** C09: As soon as possible, or a day and a slot. Also reschedules (C26). */
export default function PickTimeScreen({
  navigation,
  route,
}: NativeStackScreenProps<CustomerStackParamList, 'PickTime'>) {
  const { t } = useTranslation();
  const { lang } = useLang();
  const rescheduleId = route.params?.rescheduleId;
  // Only the pack flow passes a date; every other flow uses a fixed-price job.
  const packFlow = !!route.params?.date;

  const [query] = useState<SlotsQuery>(() => {
    if (rescheduleId) {
      const b = getBooking(rescheduleId);
      return {
        mode: b.mode,
        category_slug: b.mode === 'pack' ? undefined : b.category.slug,
        pack_slug: b.pack?.slug,
        duration_hours: b.mode === 'by_time' ? hoursOf(b) : undefined,
        days: 7,
      };
    }
    const d = route.params?.draft;
    if (d?.mode === 'by_time') {
      return {
        mode: 'by_time',
        category_slug: d.categorySlug ?? 'cook',
        duration_hours: d.hours,
        days: 7,
      };
    }
    return {
      mode: packFlow ? 'pack' : 'fixed',
      category_slug: packFlow ? undefined : d?.categorySlug ?? 'electrician',
      days: 7,
    };
  });
  const [data] = useState(() => slotsFor(query));

  const [dayDate, setDayDate] = useState<string | null>(
    route.params?.date ?? data.days.find(d => d.available)?.date ?? null,
  );
  const [choice, setChoice] = useState<Schedule | null>(null);

  const day = data.days.find(d => d.date === dayDate) ?? null;
  const mode = query.mode;
  const showAsap = mode !== 'pack' && mode !== 'crew_day';

  const chooseDay = (date: string) => {
    setDayDate(date);
    setChoice(null);
  };

  // UI-only: confirming a reschedule goes back to the booking, otherwise on to Review.
  const onContinue = () => {
    if (!choice) {
      return;
    }
    if (rescheduleId) {
      navigation.reset({
        index: 1,
        routes: [
          { name: 'Tabs' },
          { name: 'BookingDetail', params: { id: rescheduleId } },
        ],
      });
      return;
    }
    // The draft (with the chosen time) and the address go on to Review.
    const base = route.params?.draft ?? sampleDraft(packFlow ? 'pack' : 'fixed');
    navigation.navigate('Review', {
      draft: { ...base, schedule: choice },
      address: route.params?.address,
    });
  };

  const body = (
      <>
        {data.busy_hint ? (
          <Banner
            tone="info"
            message={lang === 'hi' ? data.busy_hint.hi : data.busy_hint.en}
          />
        ) : null}
        {showAsap ? (
          <RadioCard
            title={t('booking.time.asap')}
            helper={
              data.asap.available
                ? t('booking.time.asapHelp', { minutes: data.asap.eta_minutes })
                : t(`booking.time.asapOff.${data.asap.reason ?? 'full'}`)
            }
            selected={choice?.type === 'asap'}
            onPress={() => {
              if (data.asap.available) {
                setChoice({ type: 'asap' });
              }
            }}
            testID="asap"
          />
        ) : null}
        <AppText variant="sectionTitleS">{t('booking.time.pickDay')}</AppText>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.dayRow}
        >
          {data.days.map(d => (
            <ChoiceChip
              key={d.date}
              label={formatDay(d.date, lang)}
              selected={d.date === dayDate}
              unavailable={!d.available}
              onPress={() => chooseDay(d.date)}
              testID={`day-${d.date}`}
            />
          ))}
        </ScrollView>
        {data.days.every(d => !d.available) ? (
          <AppText variant="body" color={colors.textMuted}>
            {t('booking.time.allFull')}
          </AppText>
        ) : null}
        {day && day.remaining !== undefined ? (
          <AppText variant="caption" color={colors.leafText}>
            {t('packs.left', { count: day.remaining })}
          </AppText>
        ) : null}
        {day
          ? groupByPeriod(day.slots).map(g => (
              <View key={g.period} style={styles.group}>
                <AppText variant="bodySSemibold" color={colors.textMuted}>
                  {t(`booking.time.period.${g.period}`)}
                </AppText>
                <View style={styles.chips}>
                  {g.slots.map(s => (
                    <ChoiceChip
                      key={s.start}
                      label={formatTime(s.start, lang)}
                      selected={
                        choice?.type === 'slot' && choice.start === s.start
                      }
                      unavailable={!s.available}
                      onPress={() => {
                        setChoice({ type: 'slot', start: s.start });
                      }}
                      testID={`slot-${s.label}`}
                    />
                  ))}
                </View>
              </View>
            ))
          : null}
      </>
    );

  return (
    <Screen
      scroll
      gap={14}
      header={
        <TopBar
          gutter={20}
          onBack={() => navigation.goBack()}
          backLabel={t('common.back')}
          title={t(
            rescheduleId
              ? 'booking.time.rescheduleTitle'
              : 'booking.time.title',
          )}
        />
      }
      footer={
        <StickyFooter gutter={20}>
          {choice?.type === 'slot' ? (
            <AppText variant="caption" color={colors.textMuted}>
              {formatSlot(choice.start, lang)}
            </AppText>
          ) : null}
          <PrimaryButton
            title={
              rescheduleId
                ? t('booking.time.confirmTime')
                : t('booking.time.continue')
            }
            disabled={!choice}
            onPress={onContinue}
            testID="time-continue"
          />
        </StickyFooter>
      }
    >
      {body}
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dayRow: { flexDirection: 'row', gap: 8 },
  group: { gap: 8 },
});
