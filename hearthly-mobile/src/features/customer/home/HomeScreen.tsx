import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import {
  Title,
  AppText,
  Banner,
  Icon,
  IconButton,
  OfflineState,
  Screen,
  SecondaryButton,
  useBarColors,
} from '@/shared/components';
import { demoFlags } from '@/config/demo';
import { useLang } from '@/shared/hooks/useLang';
import { formatDate } from '@/shared/format';
import { colors, radius, type } from '@/shared/theme';
import type { CustomerNav } from '@/navigation/types';
import DescribeSheet from '../catalog/DescribeSheet';
import { categoryIcon, hasResults, searchCatalog } from '../catalog/logic';
import { CATEGORIES, DEFAULT_ADDRESS, HOME } from '../data';
import { HomeRegularHelp } from '../regular/RegularHelpCards';
import AddressSwitcher, { addressLine } from './AddressSwitcher';

/**
 * C06: address header (on the brand bar), search, categories, festival card.
 * Account is a bottom tab, so the header has no account button.
 */
export default function CustomerHomeScreen() {
  const { t } = useTranslation();
  const nav = useNavigation<CustomerNav>();
  const { lang, tx } = useLang();
  const bar = useBarColors();
  const [address, setAddress] = useState(DEFAULT_ADDRESS);

  const [query, setQuery] = useState('');
  const [describe, setDescribe] = useState(false);
  const [noted, setNoted] = useState(false);
  const [switcher, setSwitcher] = useState(false);

  const results = useMemo(() => searchCatalog(CATEGORIES, query), [query]);
  const searching = query.trim().length > 0;

  const data = HOME;
  const addr = address;

  const header = (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('switcher.title')}
        onPress={() => setSwitcher(true)}
        style={styles.addr}
      >
        <Icon name="location" size={20} color={bar.accent} />
        <View style={styles.flex}>
          <AppText variant="small" color={bar.muted}>
            {t('home.serviceAt')}
          </AppText>
          <AppText
            variant="bodySemibold"
            color={bar.foreground}
            numberOfLines={1}
          >
            {addr ? addressLine(addr) : t('home.noAddress')}
          </AppText>
        </View>
        <Icon name="dropdown" size={18} color={bar.foreground} />
      </Pressable>
      {/* No account button here: Account is a tab at the bottom. */}
    </View>
  );

  let body: React.ReactNode;
  if (demoFlags.offline) {
    body = <OfflineState onRetry={() => {}} />;
  } else {
    body = (
      <>
        {searching ? (
          <View style={styles.gap}>
            {!hasResults(results) ? (
              <AppText variant="body" color={colors.textMuted}>
                {t('home.noResults', { query: query.trim() })}
              </AppText>
            ) : null}
            {results.categories.map(c => (
              <ResultRow
                key={c.id}
                label={tx(c.name)}
                icon={categoryIcon(c.icon, c.slug)}
                onPress={() =>
                  nav.navigate('Category', { slug: c.slug, address })
                }
              />
            ))}
            {results.services.map(({ category, service }) => (
              <ResultRow
                key={service.id}
                label={tx(service.name)}
                sub={tx(category.name)}
                icon={categoryIcon(category.icon, category.slug)}
                onPress={() =>
                  nav.navigate('Category', { slug: category.slug, address })
                }
              />
            ))}
            <SecondaryButton
              compact
              title={t('home.voiceLabel')}
              icon="voice"
              onPress={() => setDescribe(true)}
            />
          </View>
        ) : (
          <>
            <HomeRegularHelp />
            {data.festival ? (
              <View style={styles.festival}>
                <View style={styles.flex}>
                  <AppText variant="sectionTitleS" color={colors.ink}>
                    {t('home.festivalTitle', {
                      label: tx(data.festival.label),
                    })}
                  </AppText>
                  <AppText variant="caption" color={colors.ink}>
                    {t('home.festivalSub', {
                      count: data.festival.pack_count,
                      date: formatDate(data.festival.ends_at, lang),
                    })}
                  </AppText>
                </View>
                <SecondaryButton
                  compact
                  title={t('home.seePacks')}
                  onPress={() => nav.navigate('Packs')}
                />
              </View>
            ) : null}
            <AppText variant="sectionTitleS">{t('home.whatDoYouNeed')}</AppText>
            <View style={styles.grid}>
              {data.categories.map(c => (
                <Pressable
                  key={c.slug}
                  accessibilityRole="button"
                  accessibilityLabel={tx(c.name)}
                  onPress={() =>
                    nav.navigate('Category', { slug: c.slug, address })
                  }
                  style={styles.tile}
                >
                  <View style={styles.tileIcon}>
                    <Icon
                      name={categoryIcon(c.icon, c.slug)}
                      size={26}
                      color={colors.ink}
                    />
                  </View>
                  <AppText variant="small" align="center" numberOfLines={2}>
                    {tx(c.name)}
                  </AppText>
                </Pressable>
              ))}
            </View>
          </>
        )}
        {noted ? <Banner tone="success" message={t('describe.saved')} /> : null}
      </>
    );
  }

  return (
    <Screen scroll header={header} gap={16}>
      <Title>{t('home.heading')}</Title>
      <View style={styles.search}>
        <Icon name="search" size={20} color={colors.textMuted} />
        <TextInput
          testID="home-search"
          accessibilityLabel={t('home.searchLabel')}
          placeholder={t('home.searchPlaceholder')}
          placeholderTextColor={colors.textMuted}
          value={query}
          onChangeText={setQuery}
          returnKeyType="search"
          style={styles.searchInput}
        />
        {query ? (
          <IconButton
            icon="close"
            size={18}
            accessibilityLabel={t('common.cancel')}
            onPress={() => setQuery('')}
          />
        ) : null}
        <IconButton
          icon="voice"
          accessibilityLabel={t('home.voiceLabel')}
          onPress={() => setDescribe(true)}
        />
      </View>
      {body}
      <DescribeSheet
        visible={describe}
        onClose={() => setDescribe(false)}
        onSave={() => setNoted(true)}
      />
      <AddressSwitcher
        visible={switcher}
        onClose={() => setSwitcher(false)}
        onChanged={setAddress}
      />
    </Screen>
  );
}

function ResultRow({
  label,
  sub,
  icon,
  onPress,
}: {
  label: string;
  sub?: string;
  icon: React.ComponentProps<typeof Icon>['name'];
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={styles.result}
    >
      <Icon name={icon} size={22} />
      <View style={styles.flex}>
        <AppText variant="bodySemibold">{label}</AppText>
        {sub ? (
          <AppText variant="caption" color={colors.textMuted}>
            {sub}
          </AppText>
        ) : null}
      </View>
      <Icon name="next" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { gap: 12 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  addr: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 14,
    paddingRight: 4,
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 8,
    fontFamily: type.body.family,
    fontSize: type.body.size,
    color: colors.ink,
  },
  festival: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: radius.card,
    backgroundColor: colors.marigoldSoft,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 },
  tile: { width: '25%', alignItems: 'center', gap: 6, paddingHorizontal: 2 },
  tileIcon: {
    width: 60,
    height: 60,
    borderRadius: radius.card,
    backgroundColor: colors.indigoSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
});
