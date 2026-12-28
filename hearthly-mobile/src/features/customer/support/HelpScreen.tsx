import React, { useState } from 'react';
import { Linking, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import {
  AppText,
  Banner,
  Card,
  Icon,
  Screen,
  TopBar,
} from '@/shared/components';
import type { IconName } from '@/shared/components';
import { env } from '@/config/env';
import { useLang } from '@/shared/hooks/useLang';
import { colors, radius, type } from '@/shared/theme';
import type { CustomerNav } from '@/navigation/types';
import FaqList from './FaqList';
import { FAQ_TOPICS, TICKETS } from './data';
import { openTickets, searchFaqs } from './logic';

/** C30 (CUS-SUP-04): search, chat / call / WhatsApp, topics, my requests. */
export default function HelpScreen() {
  const { t } = useTranslation();
  const nav = useNavigation<CustomerNav>();
  const { lang, tx } = useLang();
  const [query, setQuery] = useState('');
  const [problem, setProblem] = useState(false);
  const found = searchFaqs(FAQ_TOPICS, query, lang);
  const open = openTickets(TICKETS);
  const number = env.helpline;

  const link = (url: string) => {
    setProblem(false);
    Linking.openURL(url).catch(() => setProblem(true));
  };
  const digits = number.replace(/\D/g, '');

  return (
    <Screen
      scroll
      gap={16}
      testID="help-screen"
      header={<TopBar title={t('support.help.title')} gutter={20} />}
    >
      <View style={styles.search}>
        <Icon name="search" size={20} color={colors.textMuted} />
        <TextInput
          testID="help-search"
          accessibilityLabel={t('support.help.searchLabel')}
          placeholder={t('support.help.searchPlaceholder')}
          placeholderTextColor={colors.textMuted}
          value={query}
          onChangeText={setQuery}
          returnKeyType="search"
          style={styles.searchInput}
        />
      </View>

      {query.trim() ? (
        found.length ? (
          <FaqList items={found} />
        ) : (
          <AppText variant="body" color={colors.textMuted}>
            {t('support.help.noResults', { query: query.trim() })}
          </AppText>
        )
      ) : (
        <>
          <View style={styles.tiles}>
            <Tile
              icon="help"
              label={t('support.help.chat')}
              onPress={() => nav.navigate('ReportProblem')}
              testID="help-chat"
            />
            <Tile
              icon="call"
              label={
                number
                  ? t('support.help.callNumber', { number })
                  : t('support.help.call')
              }
              onPress={() =>
                number ? link(`tel:${number}`) : setProblem(true)
              }
              testID="help-call"
            />
            <Tile
              icon="help"
              tint={colors.leaf}
              label={t('support.help.whatsapp')}
              onPress={() =>
                digits
                  ? link(
                      `https://wa.me/${digits}?text=${encodeURIComponent(
                        t('support.help.whatsappMessage'),
                      )}`,
                    )
                  : setProblem(true)
              }
              testID="help-whatsapp"
            />
          </View>
          {problem ? (
            <Banner tone="warning" message={t('support.help.noNumber')} />
          ) : null}

          <View style={styles.group}>
            <AppText variant="sectionTitleS">{t('support.help.topics')}</AppText>
            <Card style={styles.list}>
              {FAQ_TOPICS.map((topic, i) => (
                <Row
                  key={topic.id}
                  label={tx(topic.title)}
                  last={false}
                  first={i === 0}
                  onPress={() => nav.navigate('FaqTopic', { topicId: topic.id })}
                  testID={`topic-${topic.id}`}
                />
              ))}
              <Row
                label={t('support.help.tickets')}
                note={open ? t('support.help.ticketsOpen', { count: open }) : undefined}
                last
                onPress={() => nav.navigate('Tickets')}
                testID="help-tickets"
              />
            </Card>
          </View>
        </>
      )}

      <View accessibilityRole="summary" style={styles.sos}>
        <Icon name="warning" size={24} color={colors.roseText} />
        <AppText variant="bodySemibold" color={colors.roseText} style={styles.flex}>
          {t('support.help.emergency')}
        </AppText>
        <Pressable
          accessibilityRole="button"
          onPress={() => link('tel:112')}
          style={styles.sosBtn}
          testID="help-112"
        >
          <AppText variant="bodySemibold" color={colors.white}>
            {t('support.help.call112')}
          </AppText>
        </Pressable>
      </View>
    </Screen>
  );
}

function Tile({
  icon,
  label,
  onPress,
  tint = colors.marigoldText,
  testID,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  tint?: string;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.tile}
    >
      <Icon name={icon} size={24} color={tint} />
      <AppText variant="captionSemibold" align="center">
        {label}
      </AppText>
    </Pressable>
  );
}

function Row({
  label,
  note,
  last,
  first,
  onPress,
  testID,
}: {
  label: string;
  note?: string;
  last: boolean;
  first?: boolean;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.row, !last && styles.divider, first && styles.first]}
    >
      <AppText variant="bodySemibold" style={styles.flex}>
        {label}
      </AppText>
      {note ? (
        <AppText variant="captionSemibold" color={colors.marigoldText}>
          {note}
        </AppText>
      ) : null}
      <Icon name="next" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  group: { gap: 8 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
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
  tiles: { flexDirection: 'row', gap: 10 },
  tile: {
    flex: 1,
    minHeight: 84,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 4,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
  },
  list: { padding: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 16,
  },
  first: {},
  divider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  sos: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    marginTop: 8,
    borderRadius: radius.card,
    backgroundColor: colors.roseSoft,
  },
  sosBtn: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: radius.sm,
    backgroundColor: colors.rose,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
