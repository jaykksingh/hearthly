import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  PrimaryButton,
  Card,
  EmptyState,
  OfflineState,
  Screen,
  StatusPill,
  TopBar,
} from '@/shared/components';
import { demoFlags } from '@/config/demo';
import { useLang } from '@/shared/hooks/useLang';
import { formatPaise } from '@/shared/format';
import { colors } from '@/shared/theme';
import type { CustomerStackParamList, Pack } from '@/types';
import { packPrice } from '../booking/logic';
import { PACKS } from '../data';
import { PackPrice, PackSlots } from './PackParts';

/** Festival packs (CUS-HOME-05): each pack with its open days. */
export default function PacksScreen({
  navigation,
}: NativeStackScreenProps<CustomerStackParamList, 'Packs'>) {
  const { t } = useTranslation();
  let body: React.ReactNode;
  if (demoFlags.offline) {
    body = <OfflineState onRetry={() => {}} />;
  } else if (PACKS.length === 0) {
    body = <EmptyState message={t('packs.empty')} />;
  } else {
    body = PACKS.map(p => (
      <PackCard
        key={p.id}
        pack={p}
        onOpen={() => navigation.navigate('PackDetail', { slug: p.slug })}
      />
    ));
  }

  return (
    <Screen
      scroll
      gap={14}
      header={
        <TopBar
          gutter={20}
          onBack={() => navigation.goBack()}
          backLabel={t('common.back')}
          title={t('packs.title')}
        />
      }
    >
      {body}
    </Screen>
  );
}

function PackCard({ pack, onOpen }: { pack: Pack; onOpen: () => void }) {
  const { t } = useTranslation();
  const { tx } = useLang();
  const price = packPrice(pack);
  const save = pack.mrp_paise ? pack.mrp_paise - price.paise : 0;
  return (
    <Card style={styles.card} testID={`pack-${pack.slug}`}>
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
      <AppText variant="bodySSemibold">{t('packs.includes')}</AppText>
      {pack.items.map(i => (
        <AppText key={i.service_id} variant="caption" color={colors.textMuted}>
          {`${i.qty} × ${tx(i.name)}`}
        </AppText>
      ))}
      <AppText variant="bodySSemibold">{t('packs.slots')}</AppText>
      <PackSlots pack={pack} />
      <PrimaryButton
        compact
        title={t('packs.book')}
        onPress={onOpen}
        testID={`pack-book-${pack.slug}`}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 4, alignItems: 'flex-start' },
  card: { gap: 8 },
  top: { flexDirection: 'row', gap: 12 },
});
