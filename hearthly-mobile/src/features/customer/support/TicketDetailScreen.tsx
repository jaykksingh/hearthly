import React, { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Card,
  IconButton,
  Screen,
  StatusPill,
  TopBar,
} from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { formatDate, formatTime } from '@/shared/format';
import { colors, radius, type } from '@/shared/theme';
import type { CustomerStackParamList } from '@/types';
import { TICKETS } from './data';
import { statusTone } from './TicketsScreen';
import type { TicketMessage } from './types';

export default function TicketDetailScreen({
  navigation,
  route,
}: NativeStackScreenProps<CustomerStackParamList, 'TicketDetail'>) {
  const { t } = useTranslation();
  const { lang } = useLang();
  const ticket = TICKETS.find(x => x.id === route.params.id) ?? TICKETS[0];
  const [extra, setExtra] = useState<TicketMessage[]>([]);
  const [draft, setDraft] = useState('');
  const messages = [...ticket.messages, ...extra];

  const send = () => {
    if (!draft.trim()) {
      return;
    }
    setExtra(m => [
      ...m,
      {
        id: `local-${m.length}`,
        from: 'you',
        body: draft.trim(),
        at: '2026-10-29T06:40:00+05:30',
      },
    ]);
    setDraft('');
  };

  return (
    <Screen
      scroll
      gap={12}
      testID="ticket-detail-screen"
      header={
        <TopBar
          onBack={() => navigation.goBack()}
          backLabel={t('common.back')}
          title={ticket.ref}
          right={
            <StatusPill
              tone={statusTone[ticket.status]}
              label={t(`support.tickets.status.${ticket.status}`)}
            />
          }
        />
      }
    >
      <AppText variant="bodySemibold">
        {t(`support.report.cat.${ticket.category}`)}
      </AppText>
      {messages.map(m => (
        <Card
          key={m.id}
          style={[styles.msg, m.from === 'you' ? styles.mine : undefined]}
        >
          <AppText variant="captionSemibold" color={colors.textMuted}>
            {m.from === 'you' ? t('support.tickets.you') : t('support.tickets.support')}
            {' · '}
            {formatDate(m.at, lang)}, {formatTime(m.at, lang)}
          </AppText>
          <AppText variant="body">{m.body}</AppText>
        </Card>
      ))}
      <View style={styles.reply}>
        <TextInput
          testID="ticket-reply"
          accessibilityLabel={t('support.tickets.replyLabel')}
          placeholder={t('support.tickets.replyPlaceholder')}
          placeholderTextColor={colors.textMuted}
          value={draft}
          onChangeText={setDraft}
          multiline
          style={styles.input}
        />
        <IconButton
          icon="next"
          filled
          accessibilityLabel={t('support.tickets.sendReply')}
          onPress={send}
          disabled={!draft.trim()}
          testID="ticket-send"
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  msg: { gap: 4 },
  mine: { backgroundColor: colors.indigoSoft },
  reply: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: {
    flex: 1,
    minHeight: 52,
    maxHeight: 120,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: type.body.family,
    fontSize: type.body.size,
    color: colors.ink,
  },
});
