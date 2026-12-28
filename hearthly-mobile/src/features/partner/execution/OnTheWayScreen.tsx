import React, { useEffect, useRef, useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  PrimaryButton,
  Screen,
  SecondaryButton,
  StickyFooter,
} from '@/shared/components';
import { localizeProper } from '@/shared/format';
import { useLang } from '@/shared/hooks/useLang';
import { colors } from '@/shared/theme';
import type { PartnerStackParamList } from '@/types';
import { CustomerCard, DarkPanel, ExecHeader } from './ExecParts';
import {
  DISTANCE_KM,
  ETA_MINUTES,
  GEOFENCE_DISTANCE_M,
  SAMPLE_JOB as job,
} from './data';
import { isRunningLate, navigationUrl } from './logic';

type Props = NativeStackScreenProps<PartnerStackParamList, 'OnTheWay'>;

/** P10 / PAR-JOB-01: navigate, ETA and "I've arrived". */
export default function OnTheWayScreen({ route, navigation }: Props) {
  const { assignmentId } = route.params;
  const { t } = useTranslation();
  const { lang, tx } = useLang();
  const [minutes, setMinutes] = useState(ETA_MINUTES);
  const [outside, setOutside] = useState(false);
  const tries = useRef(0);
  const entered = useRef(Date.now());

  // Demo: one minute of ETA per real minute.
  useEffect(() => {
    const id = setInterval(() => setMinutes(m => Math.max(1, m - 1)), 60000);
    return () => clearInterval(id);
  }, []);

  const left = +((DISTANCE_KM * minutes) / ETA_MINUTES).toFixed(1);
  const progress = Math.round(
    35 + ((ETA_MINUTES - minutes) / ETA_MINUTES) * 60,
  );
  const slotStart = entered.current + job.slot_in_min * 60000;
  const late = isRunningLate(slotStart, minutes, Date.now());
  const name = tx(job.customer);

  // First tap is outside the geofence (demo), the second is accepted.
  const arrive = () => {
    tries.current += 1;
    if (tries.current === 1) {
      setOutside(true);
      return;
    }
    navigation.replace('StartCode', { assignmentId });
  };

  return (
    <Screen
      scroll
      header={
        <ExecHeader
          title={t('partnerExec.onTheWay.title')}
          onBack={() => navigation.goBack()}
          onSos={() => navigation.navigate('Sos', { assignmentId })}
        />
      }
      footer={
        <StickyFooter>
          <PrimaryButton
            variant="partner"
            title={t('partnerExec.onTheWay.arrived')}
            onPress={arrive}
            testID="arrived-button"
          />
        </StickyFooter>
      }
    >
      <View
        style={styles.map}
        accessibilityRole="image"
        accessibilityLabel={t('partnerExec.onTheWay.mapLabel')}
      >
        <AppText variant="caption" color={colors.textMuted}>
          {t('partnerExec.onTheWay.map')}
        </AppText>
        <SecondaryButton
          compact
          title={t('partnerExec.onTheWay.navigate')}
          testID="navigate-button"
          onPress={() =>
            Linking.openURL(navigationUrl(job.lat, job.lng, Platform.OS))
          }
        />
      </View>

      <DarkPanel>
        <View style={styles.between}>
          <View>
            <AppText variant="caption" color={colors.onDarkMuted}>
              {t('partnerExec.onTheWay.eta')}
            </AppText>
            <AppText
              variant="displayL"
              color={colors.white}
              tabular
              testID="eta"
            >
              {t('partnerExec.minutes', { n: minutes })}
            </AppText>
          </View>
          <AppText variant="bodyL" color={colors.onDarkMuted}>
            {t('partnerExec.onTheWay.kmLeft', { km: left })}
          </AppText>
        </View>
        <View
          style={styles.track}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: progress }}
        >
          <View style={[styles.fill, { width: `${progress}%` }]} />
        </View>
      </DarkPanel>

      {late ? (
        <Banner
          tone="warning"
          testID="late-banner"
          message={t('partnerExec.onTheWay.late', { name })}
        />
      ) : null}
      {outside ? (
        <Banner
          tone="warning"
          testID="outside-banner"
          message={t('partnerExec.onTheWay.outside', {
            m: GEOFENCE_DISTANCE_M,
          })}
        />
      ) : null}
      <Banner
        tone="success"
        message={t('partnerExec.onTheWay.informed', { name })}
      />
      <CustomerCard
        name={name}
        line={[
          localizeProper(`${job.tower}, ${job.flat}`, lang),
          t('partnerExec.onTheWay.gate', { code: job.gate_code }),
        ].join(' · ')}
        callNumber={job.customer_call_number}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  map: {
    height: 220,
    borderRadius: 14,
    backgroundColor: colors.indigoSoft,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  between: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  track: {
    height: 8,
    borderRadius: 999,
    backgroundColor: colors.darkSurface,
    overflow: 'hidden',
  },
  fill: { height: 8, backgroundColor: colors.onDarkLeaf },
});
