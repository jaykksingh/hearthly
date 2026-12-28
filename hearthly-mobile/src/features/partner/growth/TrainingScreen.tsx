import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  Card,
  EmptyState,
  Icon,
  ListenButton,
  PrimaryButton,
  Screen,
  SecondaryButton,
  SectionTitle,
  StatusPill,
  Title,
  TopBar,
} from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { formatPaise } from '@/shared/format';
import { formatDate, formatTime } from '@/shared/format/datetime';
import { colors } from '@/shared/theme';
import type { PartnerStackParamList } from '@/types';
import { training } from './data';
import { VideoTile } from '../MediaTile';
import { nextVideo, testPhase, tierState, videoProgress } from './logic';
import type { TrainingView } from './types';

type Nav = NativeStackNavigationProp<PartnerStackParamList>;

/** P23: training videos, skill test booking and tier (PAR-GRO-02/03). */
export default function TrainingScreen() {
  const { t } = useTranslation();
  const nav = useNavigation<Nav>();
  return (
    <Screen
      scroll
      gap={14}
      testID="training-screen"
      header={
        <TopBar
          onBack={() => nav.goBack()}
          backLabel={t('common.back')}
          right={
            <ListenButton
              accessibilityLabel={t('partnerEarn.training.listen')}
            />
          }
        />
      }
    >
      <TrainingBody data={training} />
    </Screen>
  );
}

export function TrainingBody({ data }: { data: TrainingView }) {
  const { t } = useTranslation();
  const { lang, tx } = useLang();
  // TODO(api): POST /partner/skill-test/book; for now only local state.
  const [booked, setBooked] = useState<string | null>(
    data.skill_test.booked_slot_id,
  );
  const [note, setNote] = useState(false);
  const test = { ...data.skill_test, booked_slot_id: booked };
  const phase = testPhase(test);
  const prog = videoProgress(data.videos);
  const next = nextVideo(data.videos);
  const tier = tierState({ ...data, skill_test: test });
  const slot = data.skill_test.slots.find(s => s.id === booked);

  return (
    <>
      <Title>{t('partnerEarn.training.title')}</Title>
      <View style={styles.tierRow}>
        <StatusPill
          testID="tier-pill"
          tone={tier.tier === 'trade' ? 'success' : 'neutral'}
          label={t(
            tier.tier === 'trade'
              ? 'partnerEarn.training.tierTrade'
              : 'partnerEarn.training.tierHelper',
          )}
        />
        {tier.dayRatePaise ? (
          <AppText
            variant="bodySSemibold"
            color={colors.leafText}
            testID="day-rate"
          >
            {t('partnerEarn.training.dayRate', {
              amount: formatPaise(tier.dayRatePaise),
            })}
          </AppText>
        ) : null}
      </View>
      {tier.tier === 'trade' ? (
        <Banner
          tone="success"
          message={t('partnerEarn.training.tradeCongrats')}
        />
      ) : null}

      {data.videos.length === 0 ? (
        <EmptyState icon="empty" message={t('partnerEarn.training.empty')} />
      ) : (
        <>
          <View style={styles.progress}>
            <View style={styles.between}>
              <AppText variant="bodySSemibold">
                {t('partnerEarn.training.progress', {
                  done: prog.done,
                  total: prog.total,
                })}
              </AppText>
              <AppText variant="bodyS" color={colors.textMuted}>
                {prog.pct}%
              </AppText>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${prog.pct}%` }]} />
            </View>
          </View>

          <SectionTitle>{t('partnerEarn.training.required')}</SectionTitle>
          {data.videos.map(v => (
            <Card
              key={v.id}
              style={[styles.video, v.id === next?.id && styles.videoNext]}
              testID={`video-${v.id}`}
            >
              <View style={styles.between}>
                <View
                  style={[
                    styles.badge,
                    v.status === 'done' && styles.badgeDone,
                  ]}
                >
                  <Icon
                    name={v.status === 'done' ? 'done' : 'play'}
                    size={18}
                    color={v.status === 'done' ? colors.white : colors.leafText}
                  />
                </View>
                <View style={styles.flex}>
                  <AppText variant="bodyLBold">{tx(v.title)}</AppText>
                  <AppText
                    variant="smallSemibold"
                    color={
                      v.status === 'done' ? colors.leafText : colors.textMuted
                    }
                  >
                    {v.status === 'done'
                      ? t('partnerEarn.training.done')
                      : v.minutes_left
                      ? t('partnerEarn.training.minutesLeft', {
                          count: v.minutes_left,
                        })
                      : ''}
                  </AppText>
                </View>
              </View>
              {v.id === next?.id ? (
                <>
                  <VideoTile
                    label={tx(v.title)}
                    duration={
                      v.minutes_left ? `${v.minutes_left}:00` : undefined
                    }
                    progressPct={v.progress_pct}
                    testID={`video-tile-${v.id}`}
                  />
                  {v.status === 'in_progress' ? (
                    <View style={styles.trackThin}>
                      <View
                        style={[styles.fill, { width: `${v.progress_pct}%` }]}
                      />
                    </View>
                  ) : null}
                  <PrimaryButton
                    variant="partner"
                    compact
                    title={t(
                      v.status === 'in_progress'
                        ? 'partnerEarn.training.continue'
                        : 'partnerEarn.training.start',
                    )}
                    // TODO(video): open the video player.
                    onPress={() => setNote(true)}
                    testID="continue-video"
                  />
                </>
              ) : null}
            </Card>
          ))}
          {note ? (
            <Banner
              tone="info"
              message={t('partnerEarn.training.playerSoon')}
            />
          ) : null}
        </>
      )}

      {phase === 'passed' ? null : (
        <>
          <SectionTitle>{t('partnerEarn.training.testTitle')}</SectionTitle>
          <AppText variant="bodyS" color={colors.textMuted}>
            {t('partnerEarn.training.testBody')}
          </AppText>
        </>
      )}
      {phase === 'booked' && slot ? (
        <Card style={styles.booked} testID="test-booked">
          <StatusPill
            tone="success"
            icon="done"
            label={t('partnerEarn.training.bookedTitle')}
          />
          <AppText variant="bodyLBold">
            {formatDate(slot.at, lang)} · {formatTime(slot.at, lang)}
          </AppText>
          <AppText variant="caption" color={colors.textMuted}>
            {tx(slot.venue)}
          </AppText>
          <AppText variant="bodyS" color={colors.leafText}>
            {t('partnerEarn.training.bookedBody')}
          </AppText>
        </Card>
      ) : null}
      {phase === 'book'
        ? data.skill_test.slots.map((s, i) => (
            <Card key={s.id} style={styles.slot} testID={`slot-${s.id}`}>
              <AppText variant="bodyLBold">
                {formatDate(s.at, lang)} · {formatTime(s.at, lang)}
              </AppText>
              <View style={styles.between}>
                <Icon name="location" size={16} color={colors.textMuted} />
                <AppText
                  variant="caption"
                  color={colors.textMuted}
                  style={styles.flex}
                >
                  {tx(s.venue)}
                </AppText>
              </View>
              {i === 0 ? (
                <PrimaryButton
                  variant="partner"
                  compact
                  title={t('partnerEarn.training.book')}
                  onPress={() => setBooked(s.id)}
                  testID={`book-${s.id}`}
                />
              ) : (
                <SecondaryButton
                  compact
                  title={t('partnerEarn.training.book')}
                  onPress={() => setBooked(s.id)}
                  testID={`book-${s.id}`}
                />
              )}
            </Card>
          ))
        : null}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  between: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tierRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  progress: { gap: 6 },
  track: {
    height: 10,
    borderRadius: 999,
    backgroundColor: colors.indigoSoft,
    overflow: 'hidden',
  },
  trackThin: {
    height: 8,
    borderRadius: 999,
    backgroundColor: colors.indigoSoft,
    overflow: 'hidden',
  },
  fill: { height: '100%', backgroundColor: colors.leaf },
  video: { gap: 10, minHeight: 64 },
  videoNext: { borderWidth: 2, borderColor: colors.leaf },
  badge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.leafSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeDone: { backgroundColor: colors.leaf },
  slot: { gap: 8 },
  booked: { gap: 6, borderColor: colors.leaf, borderWidth: 1 },
});
