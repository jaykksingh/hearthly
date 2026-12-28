import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  ChoiceChip,
  Icon,
  PrimaryButton,
  Screen,
  SecondaryButton,
  StickyFooter,
} from '@/shared/components';
import { colors } from '@/shared/theme';
import type { PartnerStackParamList } from '@/types';
import { ExecHeader } from './ExecParts';
import { tagsForStars } from './logic';

type Props = NativeStackScreenProps<PartnerStackParamList, 'RateCustomer'>;

/** PAR-SUP-02: rate the customer after the job is done. */
export default function RateCustomerScreen({ route, navigation }: Props) {
  const { t } = useTranslation();
  const [stars, setStars] = useState(route.params.stars ?? 0);
  const [tags, setTags] = useState<string[]>([]);

  const pick = (n: number) => {
    setStars(n);
    setTags([]);
  };
  const toggle = (tag: string) =>
    setTags(cur =>
      cur.includes(tag) ? cur.filter(x => x !== tag) : [...cur, tag],
    );

  // UI only: the rating is not stored yet; go back to the jobs.
  const submit = () => navigation.popToTop();

  return (
    <Screen
      scroll
      header={
        <ExecHeader
          title={t('partnerExec.rate.title')}
          onBack={() => navigation.goBack()}
        />
      }
      footer={
        <StickyFooter>
          <PrimaryButton
            variant="partner"
            title={t('partnerExec.rate.submit')}
            onPress={submit}
            disabled={stars === 0}
            testID="submit-rating"
          />
          <SecondaryButton
            title={t('partnerExec.rate.skip')}
            onPress={() => navigation.popToTop()}
            testID="skip-rating"
          />
        </StickyFooter>
      }
    >
      <AppText variant="heroQuestion">{t('partnerExec.rate.heading')}</AppText>
      <View style={styles.stars}>
        {[1, 2, 3, 4, 5].map(n => (
          <Pressable
            key={n}
            testID={`rate-star-${n}`}
            accessibilityRole="button"
            accessibilityState={{ selected: n <= stars }}
            accessibilityLabel={t('partnerExec.rate.starLabel', { n })}
            onPress={() => pick(n)}
            style={styles.star}
          >
            <Icon
              name="rating"
              size={40}
              color={n <= stars ? colors.marigold : colors.border}
              filled={n <= stars}
            />
          </Pressable>
        ))}
      </View>
      {stars > 0 ? (
        <>
          <AppText variant="bodySemibold">{t('partnerExec.rate.tags')}</AppText>
          <View style={styles.tags}>
            {tagsForStars(stars).map(tag => (
              <ChoiceChip
                key={tag}
                label={t(`partnerExec.rate.tag.${tag}`)}
                selected={tags.includes(tag)}
                onPress={() => toggle(tag)}
                testID={`tag-${tag}`}
              />
            ))}
          </View>
        </>
      ) : null}
      <AppText variant="caption" color={colors.textMuted}>
        {t('partnerExec.rate.privacy')}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stars: { flexDirection: 'row', gap: 8 },
  star: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
