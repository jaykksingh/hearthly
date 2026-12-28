import React from 'react';
import { Image, Linking, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  Card,
  PrimaryButton,
  ListenButton,
  Screen,
  SecondaryButton,
  StatusPill,
  StickyFooter,
  TopBar,
  type PillTone,
} from '@/shared/components';
import SosButton from '../sos/SosButton';
import { partnerClip } from '../clips';
import { formatMoney } from '@/shared/format';
import { localizeProper } from '@/shared/format';
import { useLang } from '@/shared/hooks/useLang';
import { colors } from '@/shared/theme';
import type { PartnerStackParamList } from '@/types';
import { findJob } from '../data';
import type { JobOutcome } from '../types';
import { formatSlotStart } from './format';
import { addressLines, jobVisibility } from './logic';

type Props = NativeStackScreenProps<PartnerStackParamList, 'JobDetail'>;

export const outcomeTone = (o: JobOutcome): PillTone =>
  o === 'upcoming' || o === 'done'
    ? 'success'
    : o === 'called_off'
    ? 'warning'
    : 'danger';

/** P09: after accepting, the full address, gate code, items, photos and notes. */
export default function JobDetailScreen({ route, navigation }: Props) {
  const { assignmentId } = route.params;
  const { t } = useTranslation();
  const { lang, tx } = useLang();
  const job = findJob(assignmentId);

  const back = () => navigation.goBack();
  const header = (
    <TopBar
      onBack={back}
      backLabel={t('common.back')}
      title={t('partnerJobs.job.title')}
      right={
        <View style={styles.rowBetween}>
          <ListenButton
            clipUrl={partnerClip('partner_job_detail')}
            accessibilityLabel={t('partnerJobs.job.listenLabel')}
          />
          <SosButton
            onPress={() => navigation.navigate('Sos', { assignmentId })}
          />
        </View>
      }
    />
  );

  const vis = jobVisibility(job);
  const a = job.address;
  const voice = job.media.filter(m => m.kind === 'voice');
  const photos = job.media.filter(m => m.kind === 'photo');
  const words = {
    today: t('partnerJobs.offer.today'),
    tomorrow: t('partnerJobs.offer.tomorrow'),
  };

  return (
    <Screen
      scroll
      header={header}
      footer={
        job.outcome === 'upcoming' || job.can.call_off ? (
          <StickyFooter>
            {job.outcome === 'upcoming' ? (
              <PrimaryButton
                variant="partner"
                title={t('partnerExec.cta.start')}
                onPress={() =>
                  navigation.navigate('OnTheWay', { assignmentId })
                }
                testID="job-exec-cta"
              />
            ) : null}
            {job.can.call_off ? (
              <SecondaryButton
                title={t('partnerJobs.job.callOff')}
                onPress={() => navigation.navigate('CallOff', { assignmentId })}
                testID="job-call-off"
              />
            ) : null}
          </StickyFooter>
        ) : undefined
      }
    >
      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <AppText variant="sectionTitle" style={styles.flex}>
            {tx(job.title)}
          </AppText>
          <StatusPill
            label={t(`partnerJobs.job.status.${job.outcome}`)}
            tone={outcomeTone(job.outcome)}
          />
        </View>
        <AppText variant="bodyS" color={colors.textMuted}>
          {t('partnerJobs.job.ref', { ref: job.ref })} ·{' '}
          {formatSlotStart(job.slot.start, Date.now(), lang, words)}
        </AppText>
        <View style={styles.rowBetween}>
          <AppText variant="small" color={colors.textMuted}>
            {t('partnerJobs.job.payout')}
          </AppText>
          <AppText variant="price" tabular color={colors.leafText}>
            {formatMoney(job.payout_paise / 100)}
          </AppText>
        </View>
        {job.is_substitute ? (
          <AppText variant="smallSemibold" color={colors.marigoldText}>
            {t('partnerJobs.job.substitute')}
          </AppText>
        ) : null}
      </Card>

      {job.outcome === 'canceled' ? (
        <Banner tone="danger" message={t('partnerJobs.job.canceledBanner')} />
      ) : null}
      {job.outcome === 'replaced' ? (
        <Banner tone="warning" message={t('partnerJobs.job.replacedBanner')} />
      ) : null}
      {job.call_off.state === 'searching' ? (
        <Banner tone="info" message={t('partnerJobs.job.callOffSearching')} />
      ) : null}
      {job.call_off.state === 'substitute_found' ? (
        <Banner tone="success" message={t('partnerJobs.job.callOffFound')} />
      ) : null}

      <Card style={styles.card}>
        <AppText variant="smallSemibold" color={colors.textMuted}>
          {t('partnerJobs.job.customer')}
        </AppText>
        <AppText variant="bodySemibold">{job.customer.first_name}</AppText>
        <AppText variant="smallSemibold" color={colors.textMuted}>
          {t('partnerJobs.job.address')}
        </AppText>
        {vis.showAddress && a ? (
          <>
            {addressLines(a)
              .map(l => localizeProper(l, lang))
              .map(l => (
                <AppText key={l} variant="body">
                  {l}
                </AppText>
              ))}
            {a.lat !== null && a.lng !== null ? (
              <SecondaryButton
                compact
                title={t('partnerJobs.job.map')}
                onPress={() =>
                  Linking.openURL(`geo:${a.lat},${a.lng}?q=${a.lat},${a.lng}`)
                }
              />
            ) : null}
          </>
        ) : (
          <AppText variant="body" color={colors.textMuted}>
            {t('partnerJobs.job.addressGone')}
          </AppText>
        )}
      </Card>

      {vis.showGateCode ? (
        <Card style={styles.card} testID="gate-code-card">
          <AppText variant="smallSemibold" color={colors.textMuted}>
            {t('partnerJobs.job.gateCode')}
          </AppText>
          <AppText
            variant="displayL"
            tabular
            style={styles.code}
            testID="gate-code"
          >
            {job.gate.code}
          </AppText>
          <AppText variant="bodyS" color={colors.textMuted}>
            {t('partnerJobs.job.gateCodeHint')}
          </AppText>
          <AppText variant="bodyS">
            {t(`partnerJobs.job.gateApproval.${job.gate.approval}`)}
          </AppText>
        </Card>
      ) : null}

      <Card style={styles.card}>
        <AppText variant="smallSemibold" color={colors.textMuted}>
          {t('partnerJobs.job.items')}
        </AppText>
        {job.items.map((i, idx) => (
          <AppText key={idx} variant="body">
            {tx(i.name)} · {t('partnerJobs.job.qty', { n: i.qty })}
          </AppText>
        ))}
        {job.material_choice ? (
          <AppText variant="bodyS" color={colors.textMuted}>
            {t(`partnerJobs.material.${job.material_choice}`, {
              defaultValue: job.material_choice,
            })}
          </AppText>
        ) : null}
      </Card>

      {job.notes ? (
        <Card style={styles.card}>
          <AppText variant="smallSemibold" color={colors.textMuted}>
            {t('partnerJobs.job.notes')}
          </AppText>
          <AppText variant="body">{job.notes}</AppText>
        </Card>
      ) : null}

      {voice.map(v => (
        <Card key={v.id} style={styles.rowBetween}>
          <AppText variant="bodySemibold" style={styles.flex}>
            {t('partnerJobs.job.voiceNote')}
          </AppText>
          <ListenButton clipUrl={v.url} />
        </Card>
      ))}
      {photos.length > 0 ? (
        <Card style={styles.card}>
          <AppText variant="smallSemibold" color={colors.textMuted}>
            {t('partnerJobs.job.photos')}
          </AppText>
          <View style={styles.photos}>
            {photos.map(p => (
              <Image
                key={p.id}
                source={{ uri: p.url }}
                style={styles.photo}
                accessibilityLabel={t('partnerJobs.job.photos')}
              />
            ))}
          </View>
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: 6 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  code: { letterSpacing: 0, textAlign: 'center', color: colors.leafText },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  photo: { width: 96, height: 96, borderRadius: 10 },
});
