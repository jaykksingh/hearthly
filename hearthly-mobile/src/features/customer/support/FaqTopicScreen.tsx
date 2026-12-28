import React from 'react';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText, Screen, TopBar } from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { colors } from '@/shared/theme';
import type { CustomerStackParamList } from '@/types';
import FaqList from './FaqList';
import { FAQ_TOPICS } from './data';

export default function FaqTopicScreen({
  navigation,
  route,
}: NativeStackScreenProps<CustomerStackParamList, 'FaqTopic'>) {
  const { t } = useTranslation();
  const { tx } = useLang();
  const topic = FAQ_TOPICS.find(x => x.id === route.params.topicId);
  return (
    <Screen
      scroll
      gap={12}
      testID="faq-topic-screen"
      header={
        <TopBar
          onBack={() => navigation.goBack()}
          backLabel={t('common.back')}
          title={topic ? tx(topic.title) : t('support.help.title')}
        />
      }
    >
      {topic && topic.items.length ? (
        <FaqList items={topic.items} />
      ) : (
        <AppText variant="body" color={colors.textMuted}>
          {t('support.topic.empty')}
        </AppText>
      )}
    </Screen>
  );
}
