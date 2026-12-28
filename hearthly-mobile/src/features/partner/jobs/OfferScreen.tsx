import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  Card,
  EmptyState,
  IconButton,
  ListenButton,
  PrimaryButton,
  Screen,
  SecondaryButton,
  StickyFooter,
} from '@/shared/components';
import SosButton from '../sos/SosButton';
import { partnerClip } from '../clips';
import { formatMoney } from '@/shared/format';
import { useLang } from '@/shared/hooks/useLang';
import { colors } from '@/shared/theme';
import type { PartnerStackParamList } from '@/types';
import { CountdownRing } from './CountdownRing';
import { formatSlotStart, locationText } from './format';
import { useCountdown, useNow } from './hooks';
import { findOffer, OFFER_SECONDS } from '../data';

type Props = NativeStackScreenProps<PartnerStackParamList, 'Offer'>;

/** P08: full-screen incoming offer with countdown, then expired or taken. */
export default function OfferScreen({ route, navigation }: Props) {
  const { offerId } = route.params;
  const { t } = useTranslation();
  const { lang, tx } = useLang();
  const offer = findOffer(offerId);
  const [busy, setBusy] = useState<'accept' | 'decline' | null>(null);
  const now = useNow(500);
  const secondsLeft = useCountdown(OFFER_SECONDS);

  const exit = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    }
  };

  if (secondsLeft <= 0) {
    return (
      <Screen>
        <View style={styles.center}>
          <EmptyState
            icon="empty"
            message={`${t('partnerJobs.offer.expiredTitle')}\n${t(
              'partnerJobs.offer.expiredBody',
            )}`}
            actionLabel={t('partnerJobs.offer.close')}
            onAction={exit}
          />
        </View>
      </Screen>
    );
  }

  const total = OFFER_SECONDS;

  const onAccept = () => {
    setBusy('accept');
    navigation.replace('JobDetail', { assignmentId: 'asg-1' });
  };

  const onDecline = () => {
    setBusy('decline');
    exit();
  };

  const km = offer.distance_km;
  return (
    <Screen
      scroll
      header={
        <View style={styles.top}>
          <IconButton
            icon="close"
            onPress={exit}
            accessibilityLabel={t('partnerJobs.offer.close')}
          />
          <AppText variant="screenTitle" style={styles.flex}>
            {t('partnerJobs.offer.newJob')}
          </AppText>
          <ListenButton
            clipUrl={partnerClip(offer.listen?.key ?? 'partner_offer_intro')}
            accessibilityLabel={t('partnerJobs.offer.listenLabel')}
          />
          <SosButton onPress={() => navigation.navigate('Sos')} />
        </View>
      }
      footer={
        <StickyFooter>
          <PrimaryButton
            variant="partner"
            title={t('partnerJobs.offer.accept')}
            onPress={onAccept}
            loading={busy === 'accept'}
            disabled={busy !== null || secondsLeft <= 0}
            testID="offer-accept"
          />
          <SecondaryButton
            title={t('partnerJobs.offer.decline')}
            onPress={onDecline}
            disabled={busy !== null}
            testID="offer-decline"
          />
        </StickyFooter>
      }
    >
      <CountdownRing
        secondsLeft={secondsLeft}
        totalSeconds={total}
        label={t('partnerJobs.offer.secondsLeft')}
      />
      <View style={styles.center2}>
        <AppText variant="small" color={colors.textMuted}>
          {t('partnerJobs.offer.youWillGet')}
        </AppText>
        <AppText variant="displayL" tabular color={colors.leafText}>
          {formatMoney(offer.payout_paise / 100)}
        </AppText>
        <AppText variant="sectionTitle" align="center">
          {tx(offer.title)}
        </AppText>
        {offer.is_substitute ? (
          <AppText variant="smallSemibold" color={colors.marigoldText}>
            {t('partnerJobs.offer.substitute')}
          </AppText>
        ) : null}
      </View>
      <Card style={styles.card}>
        <Row
          label={t('partnerJobs.offer.when')}
          value={
            offer.slot.asap
              ? t('partnerJobs.offer.asap')
              : formatSlotStart(offer.slot.start, now, lang, {
                  today: t('partnerJobs.offer.today'),
                  tomorrow: t('partnerJobs.offer.tomorrow'),
                })
          }
        />
        <Row
          label={t('partnerJobs.offer.where')}
          value={`${locationText(offer.location, lang)}${
            km !== null ? ` · ${t('partnerJobs.offer.distance', { km })}` : ''
          }`}
        />
        {offer.items.length > 0 ? (
          <Row
            label={t('partnerJobs.offer.what')}
            value={offer.items.map(i => `${tx(i.name)} × ${i.qty}`).join('\n')}
          />
        ) : null}
        {offer.material_choice ? (
          <Row
            label={t('partnerJobs.offer.material')}
            value={t(`partnerJobs.material.${offer.material_choice}`)}
          />
        ) : null}
      </Card>
      <Banner
        tone="neutral"
        message={`${t('partnerJobs.offer.addressLater')}${
          offer.has_photos || offer.has_voice
            ? `\n${t('partnerJobs.offer.hasMedia')}`
            : ''
        }`}
      />
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <AppText variant="smallSemibold" color={colors.textMuted}>
        {label}
      </AppText>
      <AppText variant="bodySemibold">{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center' },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 12,
  },
  center2: { alignItems: 'center', gap: 4 },
  card: { gap: 12 },
  row: { gap: 2 },
});
