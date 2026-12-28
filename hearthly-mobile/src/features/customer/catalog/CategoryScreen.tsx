import React, { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  Card,
  OfflineState,
  PrimaryButton,
  Screen,
  StickyFooter,
  TopBar,
} from '@/shared/components';
import { demoFlags } from '@/config/demo';
import { useLang } from '@/shared/hooks/useLang';
import { colors } from '@/shared/theme';
import type { CustomerStackParamList } from '@/types';
import { getCategory } from '../data';
import DescribeSheet from './DescribeSheet';
import RateCard from './RateCard';
import { ServiceInfo } from './ServiceRows';

/** C07 for electrician; a generic service list for every other category. */
export default function CategoryScreen({
  navigation,
  route,
}: NativeStackScreenProps<CustomerStackParamList, 'Category'>) {
  const { t } = useTranslation();
  const { tx } = useLang();
  const { slug, address } = route.params;
  const [describe, setDescribe] = useState(false);
  const [noted, setNoted] = useState(false);
  const cat = getCategory(slug);

  const header = (
    <TopBar
      gutter={20}
      onBack={() => navigation.goBack()}
      backLabel={t('common.back')}
      title={cat ? tx(cat.name) : ''}
    />
  );
  if (!cat || demoFlags.offline) {
    return (
      <Screen header={header}>
        <OfflineState onRetry={() => {}} />
      </Screen>
    );
  }

  const quoteOnly =
    cat.booking_modes.length === 1 && cat.booking_modes[0] === 'quote';
  const crew = cat.booking_modes.includes('crew_day');
  const cook = cat.slug === 'cook';
  if (!quoteOnly && !crew && !cook) {
    return <RateCard category={cat} header={header} address={address} />;
  }

  // Cook, crew and quote categories have their own booking screens.
  const book = () => {
    if (cook) {
      navigation.navigate('BookCook', { categorySlug: cat.slug, address });
    } else if (crew) {
      navigation.navigate('Crew', { categorySlug: cat.slug });
    } else {
      navigation.navigate('QuoteRequest', { categorySlug: cat.slug });
    }
  };
  const services = cat.services ?? [];
  return (
    <Screen
      scroll
      header={header}
      gap={12}
      footer={
        <StickyFooter gutter={20}>
          <PrimaryButton
            title={t(
              cook
                ? 'catalog.cta.cook'
                : crew
                ? 'catalog.cta.crew'
                : 'catalog.cta.quote',
            )}
            onPress={book}
            testID="category-book"
          />
        </StickyFooter>
      }
    >
      {quoteOnly ? (
        <Card style={styles.gap}>
          <AppText variant="sectionTitleS">{t('catalog.quote.title')}</AppText>
          <AppText variant="body" color={colors.textMuted}>
            {t('catalog.quote.body')}
          </AppText>
        </Card>
      ) : services.length === 0 ? (
        <AppText variant="body" color={colors.textMuted}>
          {t('catalog.emptyServices')}
        </AppText>
      ) : (
        services.map(s => (
          <Card key={s.id}>
            <ServiceInfo service={s} />
          </Card>
        ))
      )}
      <Pressable
        accessibilityRole="button"
        onPress={() => setDescribe(true)}
        style={styles.notListed}
      >
        <AppText variant="bodySemibold" color={colors.marigoldText}>
          {t('catalog.notListed')}
        </AppText>
      </Pressable>
      {noted ? <Banner tone="success" message={t('describe.saved')} /> : null}
      <DescribeSheet
        visible={describe}
        onClose={() => setDescribe(false)}
        onSave={() => setNoted(true)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 8 },
  notListed: { minHeight: 44, justifyContent: 'center' },
});
