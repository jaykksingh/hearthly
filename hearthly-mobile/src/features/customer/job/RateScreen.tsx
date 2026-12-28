import React, { useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Avatar,
  Banner,
  ChoiceChip,
  Icon,
  PrimaryButton,
  Screen,
  StickyFooter,
  TextField,
  TopBar,
} from '@/shared/components';
import { RAMESH } from './data';
import { colors, radius } from '@/shared/theme';
import type { CustomerStackParamList } from '@/types';
import {
  canSubmitRating,
  needsProblem,
  pruneTags,
  ratingWordKey,
  tagsFor,
  toggleTag,
} from './rating';

type Props = NativeStackScreenProps<CustomerStackParamList, 'JobRate'>;

/** C22 (CUS-SUP-01): rate the worker. */
export default function RateScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const [stars, setStars] = useState(4);
  const [tags, setTags] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [rebook, setRebook] = useState(true);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const name = RAMESH.name;
  const first = name.split(' ')[0];
  const trade = RAMESH.trade;

  const pick = (n: number) => {
    setStars(n);
    setTags(prev => pruneTags(prev, n));
  };
  const submit = async () => {
    setBusy(true);
    // UI phase: nothing is sent; show the thank-you state.
    setTimeout(() => {
      setBusy(false);
      setSent(true);
    }, 400);
  };
  const goHome = () => navigation.navigate('Tabs');
  const header = (
    <TopBar gutter={20} onBack={() => navigation.navigate('Tabs')} backLabel={t('common.back')} />
  );

  if (sent) {
    return (
      <Screen header={header} testID="rate-sent">
        <Banner tone="success" title={t('custJob.rate.thanks')} message={t('custJob.rate.thanksBody', { name: first })} />
        <PrimaryButton title={t('custJob.rate.done')} onPress={goHome} />
      </Screen>
    );
  }
  const footer = (
    <StickyFooter gutter={20}>
      <PrimaryButton
        title={t('custJob.rate.submit')}
        loading={busy}
        disabled={!canSubmitRating(stars)}
        onPress={submit}
        testID="rate-submit"
      />
      <Pressable
        accessibilityRole="link"
        onPress={() => navigation.navigate('Tabs')}
        style={styles.report}
      >
        <AppText variant="captionSemibold" color={colors.roseText}>
          {t('custJob.rate.report')}
        </AppText>
      </Pressable>
    </StickyFooter>
  );
  return (
    <Screen scroll gap={18} header={header} footer={footer} testID="rate-screen">
      <View style={styles.who}>
        <Avatar name={name || '?'} size={56} />
        <View style={styles.flex}>
          <AppText variant="screenTitle">{t('custJob.rate.how', { name: first })}</AppText>
          <AppText variant="caption" color={colors.textMuted}>
            {t(`booking.trade.${trade}`, { defaultValue: trade })}
          </AppText>
        </View>
      </View>
      <View
        style={styles.stars}
        accessibilityRole="radiogroup"
        accessibilityLabel={t('custJob.rate.starsLabel', { count: stars })}
      >
        {[1, 2, 3, 4, 5].map(n => (
          <Pressable
            key={n}
            accessibilityRole="radio"
            accessibilityState={{ selected: stars === n }}
            accessibilityLabel={t('custJob.rate.star', { count: n })}
            onPress={() => pick(n)}
            style={styles.star}
            testID={`star-${n}`}
          >
            <Icon name="rating" size={40} color={n <= stars ? colors.marigold : colors.border} filled />
          </Pressable>
        ))}
      </View>
      {stars > 0 ? (
        <AppText variant="bodySemibold" color={colors.marigoldText} align="center" testID="rating-word">
          {t(`custJob.rate.word_${ratingWordKey(stars)}`)}
        </AppText>
      ) : null}
      {stars > 0 ? (
        <View style={styles.group}>
          <AppText variant="bodySemibold">
            {t(needsProblem(stars) ? 'custJob.rate.wrong' : 'custJob.rate.well')}
          </AppText>
          <View style={styles.chips}>
            {tagsFor(stars).map(tag => (
              <ChoiceChip
                key={tag}
                label={t(`custJob.rate.tag_${tag}`)}
                selected={tags.includes(tag)}
                onPress={() => setTags(toggleTag(tags, tag))}
                testID={`tag-${tag}`}
              />
            ))}
          </View>
        </View>
      ) : null}
      <TextField
        label={t('custJob.rate.more')}
        optionalLabel={t('custJob.rate.optional')}
        placeholder={t('custJob.rate.placeholder')}
        value={comment}
        onChangeText={setComment}
        multiline
        numberOfLines={3}
        testID="rate-comment"
      />
      {!needsProblem(stars) ? (
        <View style={styles.again}>
          <AppText variant="bodySemibold" style={styles.flex}>
            {t('custJob.rate.again', { name: first })}
          </AppText>
          <Switch
            value={rebook}
            onValueChange={setRebook}
            trackColor={{ true: colors.leaf, false: colors.border }}
            accessibilityLabel={t('custJob.rate.again', { name: first })}
          />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  star: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  group: { gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  again: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    paddingHorizontal: 16,
  },
  report: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
