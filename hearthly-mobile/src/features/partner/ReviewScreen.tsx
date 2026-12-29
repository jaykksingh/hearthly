import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  AppText,
  Banner,
  Card,
  Icon,
  ListenButton,
  PrimaryButton,
  Screen,
  SecondaryButton,
  StatusPill,
  StickyFooter,
  Title,
  TopBar,
  type PillTone,
} from '@/shared/components';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { env } from '@/config/env';
import { signOut, usePartner } from '@/features/auth/session';
import {
  resetToPartnerApp,
  resetToPartnerOnboarding,
  resetToWelcome,
} from '@/navigation/flow';
import { colors, spacing } from '@/shared/theme';
import type { CheckStatus } from '@/types';
import { refreshPartner } from './api';
import { partnerProfile, reviewSamples } from './data';
import { partnerErrorMessage } from './errors';
import { VideoTile } from './MediaTile';
import { partnerClip } from './clips';

function checkPill(
  t: (k: string) => string,
  s: CheckStatus,
  prefix: 'police' | 'skill',
): { label: string; tone: PillTone } {
  if (s === 'passed') {
    return { label: t(`partner.review.${prefix}Passed`), tone: 'success' };
  }
  if (s === 'failed' && prefix === 'police') {
    return { label: t('partner.review.policeFailed'), tone: 'danger' };
  }
  return {
    label: t(
      prefix === 'police'
        ? 'partner.review.policePending'
        : 'partner.review.skillPending',
    ),
    tone: 'warning',
  };
}

/**
 * P06 (PAR-KYC-05): under review, approved, and not approved with the reason
 * staff gave; then the worker can fix the application and send it again.
 */
export default function ReviewScreen({
  route,
}: NativeStackScreenProps<RootStackParamList, 'PartnerReview'>) {
  const { t } = useTranslation();
  // The Demo switcher opens a sample state; "Check status" goes back to the real one.
  const [sample, setSample] = useState(route.params?.status ?? null);
  const live = usePartner();
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const p =
    sample || !live
      ? { ...partnerProfile, ...reviewSamples[sample ?? 'under_review'] }
      : live;

  const check = async () => {
    setChecking(true);
    setError(null);
    try {
      await refreshPartner();
      setSample(null);
    } catch (e) {
      setError(partnerErrorMessage(e, t, t('errors.generic')));
    } finally {
      setChecking(false);
    }
  };

  const logOut = () => {
    resetToWelcome();
    signOut();
  };

  const police = checkPill(t, p.police_status, 'police');
  const skill = checkPill(t, p.skill_test_status, 'skill');
  const tradeName = p.trade ? t(`partner.trade.trades.${p.trade}`) : '';

  const approved = p.status === 'approved';
  const rejected = p.status === 'not_approved';

  return (
    <Screen
      scroll
      gutter={spacing.signupGutter}
      gap={16}
      header={
        <TopBar
          title=""
          right={<ListenButton clipUrl={partnerClip('review')} />}
        />
      }
      footer={
        <StickyFooter>
          {approved ? (
            <PrimaryButton
              variant="partner"
              title={t('partner.review.goHome')}
              onPress={resetToPartnerApp}
            />
          ) : rejected ? (
            <PrimaryButton
              variant="partner"
              title={t('partner.review.fix')}
              onPress={resetToPartnerOnboarding}
              testID="review-fix"
            />
          ) : (
            <PrimaryButton
              variant="partner"
              title={
                checking
                  ? t('partner.review.refreshing')
                  : t('partner.review.refresh')
              }
              loading={checking}
              onPress={check}
            />
          )}
          <SecondaryButton title={t('common.signOut')} onPress={logOut} />
        </StickyFooter>
      }
    >
      {error ? (
        <Banner tone="danger" message={error} testID="review-error" />
      ) : null}
      {approved ? (
        <View style={styles.head}>
          <View style={[styles.badge, { backgroundColor: colors.leafSoft }]}>
            <Icon name="verified" size={28} color={colors.leafText} />
          </View>
          <Title>{t('partner.review.approvedTitle')}</Title>
          <AppText variant="body" color={colors.textMuted}>
            {t('partner.review.approvedBody')}
          </AppText>
          {p.helper_only ? (
            <Banner tone="info" message={t('partner.review.helperOnly')} />
          ) : null}
        </View>
      ) : rejected ? (
        <View style={styles.head}>
          <View style={[styles.badge, { backgroundColor: colors.roseSoft }]}>
            <Icon name="warning" size={28} color={colors.roseText} />
          </View>
          <Title>{t('partner.review.notApprovedTitle')}</Title>
          <Banner
            tone="danger"
            title={t('partner.review.reasonLabel')}
            message={
              sample ? t('partner.review.reasonDefault') : p.review_reason ?? ''
            }
          />
          <AppText variant="body" color={colors.textMuted}>
            {t('partner.review.notApprovedHelp')}
          </AppText>
          {env.helpline ? (
            <AppText variant="bodySemibold">
              {t('common.helplineCall', { number: env.helpline })}
            </AppText>
          ) : null}
        </View>
      ) : (
        <>
          <View style={styles.head}>
            <View style={[styles.badge, { backgroundColor: colors.leafSoft }]}>
              <Icon
                name="done"
                size={28}
                color={colors.leafText}
                strokeWidth={2.6}
              />
            </View>
            <Title>{t('partner.review.submittedTitle')}</Title>
            <AppText variant="body" color={colors.textMuted}>
              {t('partner.review.submittedSub')}
            </AppText>
          </View>

          <Card style={styles.row}>
            <AppText variant="bodyLBold" style={styles.flex}>
              {t('partner.review.basicsTitle')}
            </AppText>
            <StatusPill tone="success" label={t('partner.review.done')} />
          </Card>
          <Card style={styles.col}>
            <AppText variant="bodyLBold">
              {t('partner.review.policeTitle')}
            </AppText>
            <StatusPill tone={police.tone} label={police.label} />
          </Card>
          <Card style={styles.col}>
            <AppText variant="bodyLBold">
              {t('partner.review.skillTitle', { trade: tradeName })}
            </AppText>
            <StatusPill tone={skill.tone} label={skill.label} />
          </Card>

          <Banner
            tone="info"
            title={t('partner.review.startTitle')}
            message={t('partner.review.startBody')}
          />

          <Card style={styles.col}>
            <AppText variant="bodyLBold">
              {t('partner.review.learnTitle')}
            </AppText>
            <AppText variant="bodyS" color={colors.textMuted}>
              {t('partner.review.learnSub')}
            </AppText>
            <VideoTile label={t('partner.review.learnTitle')} duration="4:00" />
            <SecondaryButton
              compact
              icon="play"
              title={t('partner.review.learnCta')}
              onPress={() => {}}
              disabled
            />
          </Card>
          {env.helpline ? (
            <AppText variant="bodyS" color={colors.textMuted}>
              {t('partner.review.help', { number: env.helpline })}
            </AppText>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { gap: 10, paddingTop: 6 },
  badge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  col: { gap: 8 },
});
