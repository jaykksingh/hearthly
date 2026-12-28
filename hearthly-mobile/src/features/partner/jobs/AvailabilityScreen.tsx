import React, { useEffect, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  Card,
  ChoiceChip,
  FilterChip,
  PrimaryButton,
  Screen,
  SecondaryButton,
  StickyFooter,
  TopBar,
} from '@/shared/components';
import { colors } from '@/shared/theme';
import type { PartnerStackParamList } from '@/types';
import {
  RADIUS_OPTIONS,
  fromMinutes,
  toMinutes,
  validateAvailability,
  type AvailabilityErrors,
} from './logic';
import { partnerAvailability as loaded } from '../data';
import type { AvailabilityDay } from '../types';

type Props = NativeStackScreenProps<PartnerStackParamList, 'Availability'>;

const STEP = 30;
const WEEK = [1, 2, 3, 4, 5, 6, 7];

const shift = (hhmm: string, delta: number, min: number, max: number) =>
  fromMinutes(Math.min(max, Math.max(min, (toMinutes(hhmm) ?? 0) + delta)));

/** P21: weekly hours, radius and job types (PAR-HOME-07). */
export default function AvailabilityScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const [days, setDays] = useState<AvailabilityDay[]>(loaded.days);
  const [radius, setRadius] = useState<number>(loaded.radius_km);
  const [jobTypes, setJobTypes] = useState<string[]>(loaded.job_types);
  const [errors, setErrors] = useState<AvailabilityErrors>({});
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!saved) {
      return;
    }
    const id = setTimeout(() => setSaved(false), 3000);
    return () => clearTimeout(id);
  }, [saved]);

  const header = (
    <TopBar
      onBack={() => navigation.goBack()}
      backLabel={t('common.back')}
      title={t('partnerJobs.availability.title')}
    />
  );

  const dayOf = (w: number) => days.find(d => d.weekday === w);
  const toggleDay = (w: number, on: boolean) =>
    setDays(prev =>
      on
        ? [...prev, { weekday: w, start: '09:00', end: '18:00' }].sort(
            (a, b) => a.weekday - b.weekday,
          )
        : prev.filter(d => d.weekday !== w),
    );
  const edit = (w: number, patch: (d: AvailabilityDay) => AvailabilityDay) =>
    setDays(prev => prev.map(d => (d.weekday === w ? patch(d) : d)));

  const toggleType = (type: string) =>
    setJobTypes(prev =>
      prev.includes(type) ? prev.filter(x => x !== type) : [...prev, type],
    );

  const save = () => {
    const input = { days, radius_km: radius, job_types: jobTypes };
    const v = validateAvailability(input, loaded.allowed_job_types);
    setErrors(v.fields);
    setSaved(v.ok);
  };

  const dayError = Object.keys(errors).some(k => k.startsWith('days.'));
  const typeLabel = (type: string) =>
    type === 'helper'
      ? t('partnerJobs.availability.jobTypeHelper')
      : t(`partner.trade.trades.${type}`, { defaultValue: type });

  return (
    <Screen
      scroll
      header={header}
      footer={
        <StickyFooter>
          {saved ? (
            <Banner
              tone="success"
              message={t('partnerJobs.availability.saved')}
              testID="availability-saved"
            />
          ) : null}
          <PrimaryButton
            variant="partner"
            title={t('partnerJobs.availability.save')}
            onPress={save}
            testID="availability-save"
          />
        </StickyFooter>
      }
    >
      <AppText variant="body" color={colors.textMuted}>
        {t('partnerJobs.availability.hint')}
      </AppText>
      {!loaded.configured ? (
        <Banner tone="info" message={t('partnerJobs.availability.suggested')} />
      ) : null}

      <AppText variant="sectionTitleS">
        {t('partnerJobs.availability.days')}
      </AppText>
      {WEEK.map(w => {
        const d = dayOf(w);
        return (
          <Card key={w} style={styles.day}>
            <View style={styles.row}>
              <AppText variant="bodySemibold" style={styles.flex}>
                {t(`partnerJobs.availability.weekdays.${w}`)}
              </AppText>
              <Switch
                accessibilityLabel={t(`partnerJobs.availability.weekdays.${w}`)}
                value={!!d}
                onValueChange={on => toggleDay(w, on)}
                trackColor={{ false: colors.border, true: colors.leaf }}
                thumbColor={colors.white}
              />
            </View>
            {d ? (
              <View style={styles.times}>
                <TimeStepper
                  label={t('partnerJobs.availability.from')}
                  value={d.start}
                  earlier={t('partnerJobs.availability.earlier')}
                  later={t('partnerJobs.availability.later')}
                  onShift={delta =>
                    edit(w, x => ({
                      ...x,
                      start: shift(x.start, delta, 0, 23 * 60 + 45),
                    }))
                  }
                />
                <TimeStepper
                  label={t('partnerJobs.availability.to')}
                  value={d.end}
                  earlier={t('partnerJobs.availability.earlier')}
                  later={t('partnerJobs.availability.later')}
                  onShift={delta =>
                    edit(w, x => ({
                      ...x,
                      end: shift(x.end, delta, 15, 23 * 60 + 45),
                    }))
                  }
                />
              </View>
            ) : null}
          </Card>
        );
      })}
      {errors.days ? (
        <AppText variant="bodyS" color={colors.roseText}>
          {t('partnerJobs.availability.errors.days')}
        </AppText>
      ) : null}
      {dayError ? (
        <AppText variant="bodyS" color={colors.roseText}>
          {t('partnerJobs.availability.errors.day')}
        </AppText>
      ) : null}

      <AppText variant="sectionTitleS">
        {t('partnerJobs.availability.radius')}
      </AppText>
      <View style={styles.chips}>
        {RADIUS_OPTIONS.map(km => (
          <ChoiceChip
            key={km}
            label={t('partnerJobs.availability.radiusKm', { km })}
            selected={radius === km}
            onPress={() => setRadius(km)}
            testID={`radius-${km}`}
          />
        ))}
      </View>
      {errors.radius_km ? (
        <AppText variant="bodyS" color={colors.roseText}>
          {t('partnerJobs.availability.errors.radius_km')}
        </AppText>
      ) : null}

      <AppText variant="sectionTitleS">
        {t('partnerJobs.availability.jobTypes')}
      </AppText>
      <View style={styles.chips}>
        {loaded.allowed_job_types.map(type => (
          <FilterChip
            key={type}
            label={typeLabel(type)}
            selected={jobTypes.includes(type)}
            onPress={() => toggleType(type)}
          />
        ))}
      </View>
      {errors.job_types ? (
        <AppText variant="bodyS" color={colors.roseText}>
          {t('partnerJobs.availability.errors.job_types')}
        </AppText>
      ) : null}
      <AppText variant="bodyS" color={colors.textMuted}>
        {t('partnerJobs.availability.effect')}
      </AppText>
    </Screen>
  );
}

function TimeStepper({
  label,
  value,
  earlier,
  later,
  onShift,
}: {
  label: string;
  value: string;
  earlier: string;
  later: string;
  onShift: (delta: number) => void;
}) {
  return (
    <View style={styles.stepper}>
      <AppText variant="small" color={colors.textMuted}>
        {label}
      </AppText>
      <View style={styles.row}>
        <SecondaryButton
          compact
          style={styles.step}
          title="−"
          accessibilityLabel={earlier}
          onPress={() => onShift(-STEP)}
        />
        <AppText variant="bodySemibold" tabular style={styles.time}>
          {value}
        </AppText>
        <SecondaryButton
          compact
          style={styles.step}
          title="+"
          accessibilityLabel={later}
          onPress={() => onShift(STEP)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  day: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  times: { flexDirection: 'row', gap: 16, flexWrap: 'wrap' },
  stepper: { gap: 4 },
  step: { minWidth: 48 },
  time: { minWidth: 56, textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
