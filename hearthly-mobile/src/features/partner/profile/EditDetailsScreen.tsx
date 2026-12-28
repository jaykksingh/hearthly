import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  ChoiceChip,
  Icon,
  PrimaryButton,
  Screen,
  StickyFooter,
  TextField,
  TopBar,
} from '@/shared/components';
import { colors, radius } from '@/shared/theme';
import type { PartnerStackParamList, Trade } from '@/types';
import { demoFlags } from '@/config/demo';
import { partnerProfile as p } from '../data';
import { EXPERIENCE, experienceIdFor, TRADES } from '../trade';
import type { ExperienceId } from '../trade';

/** True once approved; the trade is then read-only (PARTNER_FIELD_LOCKED). */
export const tradeLocked = (status: string | undefined) =>
  status === 'approved';

/** PAR-PRO-03: work area and experience; trade before approval only. */
export default function EditDetailsScreen({
  navigation,
}: NativeStackScreenProps<PartnerStackParamList, 'EditDetails'>) {
  const { t } = useTranslation();
  const online = !demoFlags.offline;
  const locked = tradeLocked(p.status);
  const [trade, setTrade] = useState<Trade | null>(p.trade);
  const [exp, setExp] = useState<ExperienceId | null>(
    experienceIdFor(p.experience_years),
  );
  const [area, setArea] = useState(p.work_area ?? '');

  const ready = area.trim().length > 0 && !!exp;

  // Static: nothing is persisted, saving just returns to the profile.
  const save = () => {
    if (ready) {
      navigation.goBack();
    }
  };

  const none = t('partner.edit.kycNone');
  return (
    <Screen
      scroll
      gap={16}
      header={
        <TopBar
          gutter={20}
          onBack={() => navigation.goBack()}
          backLabel={t('common.back')}
          title={t('partner.edit.title')}
        />
      }
      footer={
        <StickyFooter gutter={20}>
          {!online ? (
            <Banner tone="neutral" message={t('offline.needsInternet')} />
          ) : null}
          <PrimaryButton
            variant="partner"
            title={t('partner.edit.save')}
            disabled={!ready || !online}
            onPress={save}
          />
        </StickyFooter>
      }
    >
      <TextField
        partner
        label={t('partner.edit.area')}
        value={area}
        onChangeText={setArea}
        autoCapitalize="words"
      />

      <View style={styles.group}>
        <AppText variant="bodySemibold">{t('partner.edit.experience')}</AppText>
        <View style={styles.chips}>
          {EXPERIENCE.map(e => (
            <ChoiceChip
              key={e.id}
              label={t(`partner.trade.exp.${e.id}`)}
              selected={exp === e.id}
              onPress={() => setExp(e.id)}
            />
          ))}
        </View>
      </View>

      <View style={styles.group}>
        <AppText variant="bodySemibold">{t('partner.edit.trade')}</AppText>
        {locked ? (
          <>
            <ReadOnly
              label={p.trade ? t(`partner.trade.trades.${p.trade}`) : none}
              testID="trade-locked"
            />
            <AppText variant="caption" color={colors.textMuted}>
              {t('partner.edit.tradeLocked')}
            </AppText>
          </>
        ) : (
          <View style={styles.chips}>
            {TRADES.map(tr => (
              <ChoiceChip
                key={tr.id}
                label={t(`partner.trade.trades.${tr.id}`)}
                selected={trade === tr.id}
                onPress={() => setTrade(tr.id)}
              />
            ))}
          </View>
        )}
      </View>

      <View style={styles.group}>
        <AppText variant="sectionTitleS">{t('partner.edit.kycTitle')}</AppText>
        <AppText variant="caption" color={colors.textMuted}>
          {t('partner.edit.kycHint')}
        </AppText>
        <Field label={t('partner.edit.kycName')} value={p.kyc_name ?? none} />
        <Field
          label={t('partner.edit.kycAadhaar')}
          value={p.aadhaar_masked ?? none}
        />
        <Field label={t('partner.edit.kycUpi')} value={p.upi_id ?? none} />
      </View>
    </Screen>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.group}>
      <AppText variant="small" color={colors.textMuted}>
        {label}
      </AppText>
      <ReadOnly label={value} />
    </View>
  );
}

function ReadOnly({ label, testID }: { label: string; testID?: string }) {
  return (
    <View style={styles.readonly} testID={testID}>
      <AppText variant="body" style={styles.flex}>
        {label}
      </AppText>
      <Icon name="lock" size={18} color={colors.textMuted} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  group: { gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  readonly: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 16,
    borderRadius: radius.md,
    backgroundColor: colors.indigoSoft,
  },
});
