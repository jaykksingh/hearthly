import React, { useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  Card,
  EmptyState,
  Icon,
  LanguagePill,
  PrimaryButton,
  Screen,
  SecondaryButton,
  SectionTitle,
  Title,
} from '@/shared/components';
import { formatMoney } from '@/shared/format';
import { localizeProper } from '@/shared/format';
import { useLang } from '@/shared/hooks/useLang';
import { setLanguage } from '@/shared/i18n/language';
import { colors } from '@/shared/theme';
import type { PartnerStackParamList } from '@/types';
import SosButton from '../sos/SosButton';
import { formatSlotStart, locationText } from '../jobs/format';
import { useCountdown } from '../jobs/hooks';
import { partnerHome as home, partnerProfile as p } from '../data';
import type { Offer } from '../types';

type Nav = NativeStackNavigationProp<PartnerStackParamList>;

/** P07: greeting, online toggle with radius, today, next job and live offers. */
export default function PartnerHomeScreen() {
  const { t } = useTranslation();
  const { lang, tx } = useLang();
  const nav = useNavigation<Nav>();
  const [online, setOnline] = useState(p.online);
  const [offers, setOffers] = useState<Offer[]>(home.offers);

  const toggle = (next: boolean) => {
    setOnline(next);
    setOffers(next ? home.offers : []);
  };

  const onAccept = (offer: Offer) => {
    nav.navigate('JobDetail', { assignmentId: 'asg-1' });
    setOffers(prev => prev.filter(o => o.id !== offer.id));
  };

  const onDecline = (offer: Offer) =>
    setOffers(prev => prev.filter(o => o.id !== offer.id));

  const name = localizeProper(p.kyc_name?.split(' ')[0] ?? '', lang);
  const words = {
    today: t('partnerJobs.offer.today'),
    tomorrow: t('partnerJobs.offer.tomorrow'),
  };

  return (
    <Screen scroll>
      <View style={styles.rowBetween}>
        <Title style={styles.flex}>
          {name
            ? t('partnerJobs.greeting', { name })
            : t('partnerJobs.greetingNoName')}
        </Title>
        <LanguagePill value={lang} onChange={l => setLanguage(l)} />
        <SosButton onPress={() => nav.navigate('Sos')} />
      </View>

      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <View style={styles.flex}>
            <AppText variant="price">
              {online
                ? t('partnerJobs.home.online')
                : t('partnerJobs.home.offline')}
            </AppText>
            <AppText variant="bodyS" color={colors.textMuted}>
              {online
                ? t('partnerJobs.home.onlineHint')
                : t('partnerJobs.home.offlineHint')}
            </AppText>
          </View>
          <Switch
            accessibilityLabel={t('partnerJobs.home.toggleLabel')}
            value={online}
            onValueChange={toggle}
            trackColor={{ false: colors.border, true: colors.leaf }}
            thumbColor={colors.white}
            testID="online-toggle"
          />
        </View>
        {online ? (
          <View style={styles.cover}>
            <Icon name="verified" size={18} color={colors.leafText} />
            <AppText
              variant="bodySSemibold"
              color={colors.leafText}
              style={styles.flex}
            >
              {t('partner.home.cover')}
            </AppText>
          </View>
        ) : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => nav.navigate('Availability')}
          style={styles.rowBetween}
          testID="open-availability"
        >
          <View style={styles.flex}>
            <AppText variant="bodySSemibold">
              {t('partnerJobs.home.radius', {
                km: home.partner.radius_km,
              })}
            </AppText>
            <AppText variant="small" color={colors.textMuted}>
              {!home.availability_configured
                ? t('partnerJobs.home.availabilityHint')
                : t('partnerJobs.home.availabilityLink')}
            </AppText>
          </View>
          <Icon name="next" size={18} color={colors.textMuted} />
        </Pressable>
      </Card>

      {p.helper_only ? (
        <Banner tone="info" message={t('partner.home.helperOnly')} />
      ) : null}

      {online ? (
        <View style={styles.stats}>
          <Card style={styles.stat}>
            <AppText variant="small" color={colors.textMuted}>
              {t('partnerJobs.home.earnedToday')}
            </AppText>
            <AppText variant="price" tabular>
              {formatMoney(home.today.earnings_paise / 100)}
            </AppText>
          </Card>
          <Card style={styles.stat}>
            <AppText variant="small" color={colors.textMuted}>
              {t('partnerJobs.home.jobsToday')}
            </AppText>
            <AppText variant="price" tabular>
              {home.today.jobs_count}
            </AppText>
          </Card>
        </View>
      ) : null}

      {home.next_job ? (
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            nav.navigate('JobDetail', {
              assignmentId: (home.next_job as NonNullable<typeof home.next_job>)
                .assignment_id,
            })
          }
        >
          <Card style={styles.card}>
            <AppText variant="smallSemibold" color={colors.textMuted}>
              {t('partnerJobs.home.nextJob')}
            </AppText>
            <AppText variant="bodySemibold">{tx(home.next_job.title)}</AppText>
            <AppText variant="bodyS" color={colors.textMuted}>
              {formatSlotStart(
                home.next_job.slot.start,
                Date.now(),
                lang,
                words,
              )}
              {' · '}
              {locationText(home.next_job.location, lang)}
            </AppText>
          </Card>
        </Pressable>
      ) : null}

      <SectionTitle>{t('partnerJobs.home.offersTitle')}</SectionTitle>
      {offers.length === 0 ? (
        <EmptyState
          icon={online ? 'empty' : 'offline'}
          message={t(
            online
              ? 'partnerJobs.home.noOffersOnline'
              : 'partnerJobs.home.noOffersOffline',
          )}
        />
      ) : (
        offers.map(o => (
          <OfferRowCard
            key={o.id}
            offer={o}
            onOpen={() => nav.navigate('Offer', { offerId: o.id })}
            onAccept={() => onAccept(o)}
            onDecline={() => onDecline(o)}
          />
        ))
      )}
    </Screen>
  );
}

function OfferRowCard({
  offer,
  onOpen,
  onAccept,
  onDecline,
}: {
  offer: Offer;
  onOpen: () => void;
  onAccept: () => void;
  onDecline: () => void;
}) {
  const { t } = useTranslation();
  const { lang, tx } = useLang();
  const left = useCountdown(offer.seconds_left);
  return (
    <Card style={styles.card} testID={`offer-${offer.id}`}>
      <Pressable accessibilityRole="button" onPress={onOpen}>
        <View style={styles.rowBetween}>
          <AppText variant="bodySemibold" style={styles.flex}>
            {tx(offer.title)}
          </AppText>
          <AppText variant="price" tabular color={colors.leafText}>
            {formatMoney(offer.payout_paise / 100)}
          </AppText>
        </View>
        <AppText variant="bodyS" color={colors.textMuted}>
          {locationText(offer.location, lang)}
          {offer.distance_km !== null
            ? ` · ${t('partnerJobs.offer.distance', { km: offer.distance_km })}`
            : ''}
        </AppText>
        <AppText variant="smallSemibold" tabular color={colors.marigoldText}>
          {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
        </AppText>
      </Pressable>
      <View style={styles.rowBetween}>
        <SecondaryButton
          compact
          style={styles.flex}
          title={t('partnerJobs.offer.decline')}
          onPress={onDecline}
        />
        <PrimaryButton
          compact
          variant="partner"
          style={styles.flex}
          title={t('partnerJobs.offer.accept')}
          onPress={onAccept}
          disabled={left <= 0}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: 10 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cover: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stats: { flexDirection: 'row', gap: 12 },
  stat: { flex: 1, gap: 2 },
});
