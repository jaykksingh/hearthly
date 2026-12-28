import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  AppText,
  Avatar,
  Banner,
  Card,
  OfflineState,
  Screen,
  SecondaryButton,
  SegmentedControl,
  StatusPill,
  Title,
  type PillTone,
} from '@/shared/components';
import { localizeProper } from '@/shared/format';
import { useLang } from '@/shared/hooks/useLang';
import { formatDate, formatPhone } from '@/shared/format';
import { setLanguage } from '@/shared/i18n/language';
import { colors } from '@/shared/theme';
import LogoutButton from '@/features/common/LogoutButton';
import VersionLabel from '@/features/common/DemoSwitcher';
import type { CheckStatus, Language, PartnerStackParamList } from '@/types';
import { demoFlags } from '@/config/demo';
import { partnerProfileView } from '../data';
import { docTone, documentAlerts, effectiveStatus } from '../documents';

const checkTone = (s: CheckStatus): PillTone =>
  s === 'passed'
    ? 'success'
    : s === 'failed'
    ? 'danger'
    : s === 'pending'
    ? 'warning'
    : 'neutral';

/** P22: profile with tier, checks, language and documents (PAR-PRO-01/02). */
export default function ProfileScreen() {
  const { t, i18n } = useTranslation();
  const { lang } = useLang();
  const nav = useNavigation<NativeStackNavigationProp<PartnerStackParamList>>();
  const [renewNote, setRenewNote] = useState(false);
  // Demo switcher: the police verification has expired three days ago.
  const v = demoFlags.expiredDocument
    ? {
        ...partnerProfileView,
        documents: partnerProfileView.documents.map(d =>
          d.type === 'police_verification'
            ? {
                ...d,
                status: 'expired' as const,
                expires_at: new Date(Date.now() - 3 * 86400000).toISOString(),
              }
            : d,
        ),
      }
    : partnerProfileView;

  let body: React.ReactNode;
  if (demoFlags.offline) {
    body = <OfflineState onRetry={() => {}} />;
  } else {
    const alerts = documentAlerts(v.documents);
    body = (
      <>
        {alerts.map(({ doc, severity }) => (
          <Banner
            key={doc.type}
            testID={`doc-alert-${doc.type}`}
            tone={severity === 'expired' ? 'danger' : 'warning'}
            message={t(
              severity === 'expired'
                ? 'partner.profile.expiredAlert'
                : 'partner.profile.expiringAlert',
              {
                doc: t(`partner.profile.docs.${doc.type}`),
                date: doc.expires_at ? formatDate(doc.expires_at, lang) : '',
              },
            )}
            action={
              <View style={styles.renew}>
                <SecondaryButton
                  compact
                  title={t('partner.profile.renew')}
                  // TODO(renewal): start the re-verification flow (stub).
                  onPress={() => setRenewNote(true)}
                />
              </View>
            }
          />
        ))}
        {renewNote ? (
          <Banner tone="info" message={t('partner.profile.renewSoon')} />
        ) : null}

        <Card style={styles.who}>
          <Avatar
            name={localizeProper(v.full_name ?? '', lang) || (v.phone ?? '?')}
            size={56}
          />
          <View style={styles.flex}>
            <AppText variant="bodyLBold">
              {localizeProper(v.full_name ?? '', lang)}
            </AppText>
            <AppText variant="caption" color={colors.textMuted}>
              {v.phone ? formatPhone(v.phone) : ''}
            </AppText>
            <AppText variant="bodyS">
              {v.partner.trade
                ? t(`partner.trade.trades.${v.partner.trade}`)
                : ''}
              {v.partner.experience_years != null
                ? ` · ${t('partner.profile.experienceYears', {
                    count: v.partner.experience_years,
                  })}`
                : ''}
            </AppText>
          </View>
          <StatusPill
            testID="tier-chip"
            tone={v.tier === 'trade' ? 'success' : 'neutral'}
            label={t(`partner.profile.tier.${v.tier}`)}
          />
        </Card>

        <SecondaryButton
          title={t('partner.profile.editDetails')}
          icon="edit"
          onPress={() => nav.navigate('EditDetails')}
        />
        <SecondaryButton
          title={t('partnerJobs.home.availabilityLink')}
          icon="time"
          onPress={() => nav.navigate('Availability')}
        />
        <SecondaryButton
          title={t('partnerEarn.links.ratings')}
          icon="rating"
          onPress={() => nav.navigate('Ratings')}
          testID="link-ratings"
        />
        <SecondaryButton
          title={t('partnerEarn.links.training')}
          icon="play"
          onPress={() => nav.navigate('Training')}
          testID="link-training"
        />
        {v.partner.trade === 'cook' ? (
          <SecondaryButton
            title={t('partnerEarn.links.regular')}
            icon="cook"
            onPress={() => nav.navigate('RegularClients')}
            testID="link-regular"
          />
        ) : null}
        <SecondaryButton
          title={t('partnerEarn.links.referral')}
          icon="add"
          onPress={() => nav.navigate('Referral')}
          testID="link-referral"
        />

        <AppText variant="sectionTitleS">
          {t('partner.profile.badgesTitle')}
        </AppText>
        <View style={styles.badges}>
          {v.badges.map(b => (
            <StatusPill
              key={b.key}
              tone={checkTone(b.status)}
              icon={b.status === 'passed' ? 'verified' : undefined}
              label={`${t(`partner.profile.badges.${b.key}`)}: ${t(
                `partner.profile.checkStatus.${b.status}`,
              )}`}
            />
          ))}
        </View>

        <View style={styles.group}>
          <AppText variant="bodySemibold">{t('language.label')}</AppText>
          <SegmentedControl<Language>
            value={i18n.language === 'hi' ? 'hi' : 'en'}
            onChange={l => setLanguage(l)}
            options={[
              { value: 'hi', label: t('language.hindi') },
              { value: 'en', label: t('language.english') },
            ]}
          />
        </View>

        <AppText variant="sectionTitleS">
          {t('partner.profile.docsTitle')}
        </AppText>
        {v.documents.map(d => {
          const s = effectiveStatus(d);
          return (
            <Card key={d.type} style={styles.doc} testID={`doc-${d.type}`}>
              <View style={styles.flex}>
                <AppText variant="bodySemibold">
                  {t(`partner.profile.docs.${d.type}`)}
                </AppText>
                {d.expires_at ? (
                  <AppText variant="caption" color={colors.textMuted}>
                    {t(
                      s === 'expired'
                        ? 'partner.profile.expiredOn'
                        : 'partner.profile.expiresOn',
                      { date: formatDate(d.expires_at, lang) },
                    )}
                  </AppText>
                ) : null}
              </View>
              <StatusPill
                tone={docTone(s)}
                label={t(`partner.profile.docStatus.${s}`)}
              />
            </Card>
          );
        })}
      </>
    );
  }

  return (
    <Screen scroll gap={14}>
      <Title>{t('partner.profile.title')}</Title>
      {body}
      <LogoutButton />
      <VersionLabel role="partner" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  group: { gap: 8 },
  doc: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  renew: { alignSelf: 'flex-start', marginTop: 8 },
});
