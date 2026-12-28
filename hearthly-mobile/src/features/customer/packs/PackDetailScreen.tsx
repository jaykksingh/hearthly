import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  Card,
  OfflineState,
  PrimaryButton,
  Screen,
  StatusPill,
  StickyFooter,
  TopBar,
} from '@/shared/components';
import { demoFlags } from '@/config/demo';
import { useLang } from '@/shared/hooks/useLang';
import { formatPaise } from '@/shared/format';
import { colors } from '@/shared/theme';
import type { CustomerStackParamList } from '@/types';
import { getPack, sampleDraft } from '../data';
import { firstOpenPackDate, packPrice } from '../booking/logic';
import { PackPrice, PackSlots } from './PackParts';

/** C16 (CUS-FEST-01/02): one pack, its contents, price and open days. */
export default function PackDetailScreen({
  navigation,
  route,
}: NativeStackScreenProps<CustomerStackParamList, 'PackDetail'>) {
  const { t } = useTranslation();
  const { tx } = useLang();
  const { slug } = route.params;
  const pack = getPack(slug);
  const [date, setDate] = useState<string | null>(
    pack ? firstOpenPackDate(pack) : null,
  );

  const header = (
    <TopBar
      gutter={20}
      onBack={() => navigation.goBack()}
      backLabel={t('common.back')}
      title={pack ? tx(pack.name) : t('packs.title')}
    />
  );

  if (!pack || demoFlags.offline) {
    return (
      <Screen header={header}>
        {demoFlags.offline ? (
          <OfflineState onRetry={() => {}} />
        ) : (
          <Banner tone="info" message={t('packs.gone')} />
        )}
      </Screen>
    );
  }

  const price = packPrice(pack);
  const save = pack.mrp_paise ? pack.mrp_paise - price.paise : 0;
  const book = () => {
    navigation.navigate('PickTime', {
      date: date ?? undefined,
      draft: { ...sampleDraft('pack'), packSlug: pack.slug, categoryName: pack.name },
    });
  };

  return (
    <Screen
      scroll
      gap={14}
      header={header}
      footer={
        <StickyFooter gutter={20}>
          <PrimaryButton
            title={t('packs.book')}
            disabled={!date}
            onPress={book}
            testID="pack-book"
          />
          {!date ? (
            <AppText variant="small" color={colors.textMuted}>
              {t('packs.allSoldOut')}
            </AppText>
          ) : null}
        </StickyFooter>
      }
    >
      <Card style={styles.card}>
        <View style={styles.top}>
          <View style={styles.flex}>
            <StatusPill tone="warning" dense label={tx(pack.season_label)} />
            <AppText variant="sectionTitleS">{tx(pack.name)}</AppText>
          </View>
          <PackPrice pack={pack} />
        </View>
        <AppText variant="body" color={colors.textMuted}>
          {tx(pack.description)}
        </AppText>
        {save > 0 ? (
          <StatusPill
            tone="success"
            dense
            label={t('packs.save', { amount: formatPaise(save) })}
          />
        ) : null}
        {pack.surge ? (
          <Banner
            tone="warning"
            message={t('packs.surgeIncluded', { label: tx(pack.surge.label) })}
          />
        ) : null}
        <AppText variant="bodySSemibold">{t('packs.includes')}</AppText>
        {pack.items.map(i => (
          <AppText
            key={i.service_id}
            variant="caption"
            color={colors.textMuted}
          >
            {`${i.qty} × ${tx(i.name)}`}
          </AppText>
        ))}
      </Card>
      <AppText variant="sectionTitleS">{t('packs.slots')}</AppText>
      <PackSlots pack={pack} selected={date} onSelect={setDate} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 4, alignItems: 'flex-start' },
  card: { gap: 8 },
  top: { flexDirection: 'row', gap: 12 },
});
