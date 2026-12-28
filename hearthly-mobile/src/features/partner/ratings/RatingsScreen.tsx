import React from 'react';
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
  Screen,
  SectionTitle,
  TopBar,
} from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { formatPaise } from '@/shared/format';
import { formatDate } from '@/shared/format/datetime';
import { colors } from '@/shared/theme';
import type { PartnerStackParamList } from '@/types';
import { DEMO_NOW } from '../earnings/data';
import { dayNumber } from '../earnings/logic';
import { ratings } from './data';
import { barPercent, filledStars, showAverage } from './logic';
import type { RatingsView } from './types';

type Nav = NativeStackNavigationProp<PartnerStackParamList>;

const TAG_KEY = {
  on_time: 'tagOnTime',
  clean_work: 'tagCleanWork',
  good_behaviour: 'tagGoodBehaviour',
} as const;

/** P19: average, distribution, tips, tags and recent comments (PAR-SUP-01). */
export default function RatingsScreen() {
  const { t } = useTranslation();
  const nav = useNavigation<Nav>();
  return (
    <Screen
      scroll
      gap={16}
      testID="ratings-screen"
      header={
        <TopBar onBack={() => nav.goBack()} backLabel={t('common.back')} />
      }
    >
      <RatingsBody data={ratings} />
    </Screen>
  );
}

export function RatingsBody({ data }: { data: RatingsView }) {
  const { t } = useTranslation();
  const { lang } = useLang();
  const avg = showAverage(data);
  const when = (at: string) => {
    const diff = dayNumber(DEMO_NOW) - dayNumber(Date.parse(at));
    return diff === 1
      ? t('partnerEarn.notifications.yesterday')
      : formatDate(at, lang);
  };
  return (
    <>
      <AppText variant="screenTitle">{t('partnerEarn.ratings.title')}</AppText>
      {avg ? (
        <Card style={styles.summary} testID="rating-summary">
          <View style={styles.big}>
            <AppText variant="displayXL" tabular testID="rating-average">
              {(data.average as number).toFixed(1)}
            </AppText>
            <View
              style={styles.stars}
              accessibilityRole="image"
              accessibilityLabel={t('partnerEarn.ratings.starsLabel', {
                avg: (data.average as number).toFixed(1),
              })}
            >
              {[1, 2, 3, 4, 5].map(n => (
                <Icon
                  key={n}
                  name="rating"
                  size={14}
                  color={colors.marigold}
                  filled={n <= filledStars(data.average as number)}
                />
              ))}
            </View>
            <AppText variant="small" color={colors.textMuted}>
              {t('partnerEarn.ratings.jobs', { count: data.count })}
            </AppText>
          </View>
          <View style={styles.flex}>
            {[5, 4, 3, 2, 1].map(star => {
              const n = data.distribution[star - 1];
              return (
                <View key={star} style={styles.barRow}>
                  <AppText variant="smallSemibold" style={styles.starNo}>
                    {star}
                  </AppText>
                  <View style={styles.track}>
                    <View
                      style={[
                        styles.fill,
                        { width: `${barPercent(n, data.distribution)}%` },
                      ]}
                    />
                  </View>
                  <AppText
                    variant="small"
                    color={colors.textMuted}
                    style={styles.count}
                    tabular
                  >
                    {n}
                  </AppText>
                </View>
              );
            })}
          </View>
        </Card>
      ) : (
        <Banner
          testID="average-hidden"
          tone="info"
          message={`${t('partnerEarn.ratings.hiddenTitle')}. ${t(
            'partnerEarn.ratings.hiddenBody',
            { count: data.count },
          )}`}
        />
      )}

      <View style={styles.tips}>
        <View>
          <AppText variant="bodySSemibold" color={colors.leafText}>
            {t('partnerEarn.ratings.tips')}
          </AppText>
          <AppText variant="small" color={colors.leafText}>
            {t('partnerEarn.ratings.tipsNote')}
          </AppText>
        </View>
        <AppText variant="displayL" color={colors.leafText} tabular>
          {formatPaise(data.tips_month_paise)}
        </AppText>
      </View>

      {data.tags.length > 0 ? (
        <>
          <SectionTitle>{t('partnerEarn.ratings.says')}</SectionTitle>
          <View style={styles.tags}>
            {data.tags.map(tag => (
              <View key={tag.key} style={styles.tag}>
                <Icon name="done" size={16} color={colors.leafText} />
                <AppText variant="bodySSemibold" color={colors.leafText}>
                  {t(`partnerEarn.ratings.${TAG_KEY[tag.key]}`)} · {tag.count}
                </AppText>
              </View>
            ))}
          </View>
        </>
      ) : null}

      <SectionTitle>{t('partnerEarn.ratings.recent')}</SectionTitle>
      {data.reviews.length === 0 ? (
        <EmptyState
          icon="rating"
          message={t('partnerEarn.ratings.noReviews')}
        />
      ) : (
        data.reviews.map(r => (
          <Card key={r.id} style={styles.review} testID={`review-${r.id}`}>
            <View style={styles.between}>
              <AppText variant="captionSemibold">{r.customer_name}</AppText>
              <AppText variant="caption" color={colors.textMuted}>
                {t('partnerEarn.ratings.starsDay', {
                  stars: r.stars,
                  when: when(r.at),
                })}
              </AppText>
            </View>
            <AppText variant="body">{r.comment}</AppText>
          </Card>
        ))
      )}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 6 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  big: { alignItems: 'center', gap: 2 },
  stars: { flexDirection: 'row', gap: 2 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  starNo: { width: 12 },
  track: {
    flex: 1,
    height: 10,
    borderRadius: 999,
    backgroundColor: colors.indigoSoft,
    overflow: 'hidden',
  },
  fill: { height: '100%', backgroundColor: colors.leaf },
  count: { width: 34, textAlign: 'right' },
  tips: {
    backgroundColor: colors.leafSoft,
    borderColor: colors.leaf,
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: colors.leafSoft,
    borderWidth: 1,
    borderColor: colors.leaf,
  },
  review: { gap: 4 },
  between: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
});
