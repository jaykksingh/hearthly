import React from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  AppText,
  Card,
  PrimaryButton,
  Screen,
  StickyFooter,
  Title,
  TopBar,
} from '@/shared/components';
import { colors } from '@/shared/theme';
import type { PartnerStackParamList } from '@/types';
import { referral } from './data';

type Nav = NativeStackNavigationProp<PartnerStackParamList>;

/** PAR-GRO-04: share the partner's referral code with RN's Share API. */
export default function ReferralScreen() {
  const { t } = useTranslation();
  const nav = useNavigation<Nav>();
  const share = () =>
    Share.share({
      title: t('partnerEarn.referral.shareTitle'),
      message: t('partnerEarn.referral.message', {
        code: referral.code,
        link: referral.link,
      }),
    }).catch(() => undefined);
  return (
    <Screen
      gap={16}
      testID="referral-screen"
      header={
        <TopBar onBack={() => nav.goBack()} backLabel={t('common.back')} />
      }
      footer={
        <StickyFooter>
          <PrimaryButton
            variant="partner"
            title={t('partnerEarn.referral.share')}
            onPress={share}
            testID="share-referral"
          />
        </StickyFooter>
      }
    >
      <Title>{t('partnerEarn.referral.title')}</Title>
      <AppText variant="body" color={colors.textMuted}>
        {t('partnerEarn.referral.intro')}
      </AppText>
      <Card style={styles.code}>
        <AppText variant="caption" color={colors.textMuted}>
          {t('partnerEarn.referral.codeLabel')}
        </AppText>
        <AppText variant="displayL" tabular testID="referral-code">
          {referral.code}
        </AppText>
        <View>
          <AppText variant="bodySSemibold" color={colors.leafText}>
            {t('partnerEarn.referral.joined', { count: referral.joined_count })}
          </AppText>
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  code: { alignItems: 'center', gap: 6, paddingVertical: 24 },
});
