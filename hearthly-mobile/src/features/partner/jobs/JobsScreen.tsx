import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  AppText,
  Card,
  EmptyState,
  Screen,
  SegmentedControl,
  StatusPill,
  Title,
} from '@/shared/components';
import { formatMoney } from '@/shared/format';
import { useLang } from '@/shared/hooks/useLang';
import { colors } from '@/shared/theme';
import type { PartnerStackParamList } from '@/types';
import { formatSlotStart, locationText } from './format';
import { outcomeTone } from './JobDetailScreen';
import { pastJobs, upcomingJobs } from '../data';
import type { JobsTab } from '../types';

/** P15: My jobs with Upcoming and Done tabs (PAR-HOME-05). */
export default function JobsScreen() {
  const { t } = useTranslation();
  const { lang, tx } = useLang();
  const nav = useNavigation<NativeStackNavigationProp<PartnerStackParamList>>();
  const [tab, setTab] = useState<JobsTab>('upcoming');
  const items = tab === 'upcoming' ? upcomingJobs : pastJobs;

  const words = {
    today: t('partnerJobs.offer.today'),
    tomorrow: t('partnerJobs.offer.tomorrow'),
  };

  return (
    <Screen scroll>
      <Title>{t('tabs.partnerJobs')}</Title>
      <SegmentedControl
        value={tab}
        onChange={setTab}
        options={[
          { value: 'upcoming', label: t('partnerJobs.jobs.upcoming') },
          { value: 'done', label: t('partnerJobs.jobs.done') },
        ]}
        testID="jobs-tabs"
      />
      {items.length === 0 ? (
        <EmptyState
          message={t(
            tab === 'upcoming'
              ? 'partnerJobs.jobs.emptyUpcoming'
              : 'partnerJobs.jobs.emptyDone',
          )}
        />
      ) : (
        <>
          {items.map(j => (
            <Pressable
              key={j.assignment_id}
              accessibilityRole="button"
              onPress={() =>
                nav.navigate('JobDetail', { assignmentId: j.assignment_id })
              }
              testID={`job-${j.assignment_id}`}
            >
              <Card style={styles.card}>
                <View style={styles.row}>
                  <AppText variant="bodySemibold" style={styles.flex}>
                    {tx(j.title)}
                  </AppText>
                  <StatusPill
                    dense
                    label={t(`partnerJobs.job.status.${j.outcome}`)}
                    tone={outcomeTone(j.outcome)}
                  />
                </View>
                <AppText variant="bodyS" color={colors.textMuted}>
                  {formatSlotStart(j.slot.start, Date.now(), lang, words)} ·{' '}
                  {locationText(j.location, lang)}
                </AppText>
                <AppText variant="bodySemibold" tabular color={colors.leafText}>
                  {formatMoney(j.payout_paise / 100)}
                </AppText>
              </Card>
            </Pressable>
          ))}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
