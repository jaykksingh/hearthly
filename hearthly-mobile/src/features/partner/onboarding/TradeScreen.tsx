import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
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
  Title,
} from '@/shared/components';
import { usePartner } from '@/features/auth/session';
import { colors, radius, spacing } from '@/shared/theme';
import type { PartnerOnboardingParamList, Trade } from '@/types';
import { PartnerStepHeader } from '../PartnerStepHeader';
import { partnerClip } from '../clips';
import { openIfAlreadySent, saveTrade } from '../api';
import { partnerErrorMessage } from '../errors';
import { EXPERIENCE, ExperienceId, experienceIdFor, TRADES } from '../trade';

/**
 * P03: trade, experience and work area. Nothing selected blocks Continue, which
 * saves them (PUT /partner/onboarding/trade). Someone coming back finds what
 * they saved before.
 */
export default function TradeScreen({
  navigation,
}: NativeStackScreenProps<PartnerOnboardingParamList, 'Trade'>) {
  const { t } = useTranslation();
  const saved = usePartner();
  const [trade, setTrade] = useState<Trade | null>(saved?.trade ?? null);
  const [exp, setExp] = useState<ExperienceId | null>(
    experienceIdFor(saved?.experience_years ?? null),
  );
  const [area, setArea] = useState(saved?.work_area ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ready = !!trade && !!exp && area.trim().length > 0;

  const next = async () => {
    if (!trade || !exp || !ready || saving) {
      return;
    }
    setSaving(true);
    setError(null);
    const years = saved?.experience_years ?? null;
    try {
      await saveTrade({
        trade,
        // The same range as before keeps the exact number of years.
        experience_years:
          years !== null && experienceIdFor(years) === exp
            ? years
            : EXPERIENCE.find(e => e.id === exp)?.years ?? 0,
        work_area: area.trim(),
      });
      navigation.navigate('Identity');
    } catch (e) {
      if (!(await openIfAlreadySent(e))) {
        setError(partnerErrorMessage(e, t, t('partner.trade.saveFailed')));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      scroll
      gutter={spacing.signupGutter}
      gap={18}
      header={<PartnerStepHeader step={2} clip={partnerClip('trade')} />}
      footer={
        <StickyFooter>
          <PrimaryButton
            variant="partner"
            title={t('common.continue')}
            disabled={!ready}
            loading={saving}
            onPress={next}
            testID="trade-next"
          />
        </StickyFooter>
      }
    >
      <View>
        <Title>{t('partner.trade.title')}</Title>
        <AppText variant="bodyS" color={colors.textMuted}>
          {t('partner.trade.hint')}
        </AppText>
      </View>

      <View style={styles.grid} accessibilityRole="radiogroup">
        {TRADES.map(tr => {
          const on = trade === tr.id;
          return (
            <Pressable
              key={tr.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              onPress={() => setTrade(tr.id)}
              style={[styles.tile, on && styles.tileOn]}
            >
              <Icon
                name={tr.icon}
                size={24}
                strokeWidth={1.8}
                color={on ? colors.leafText : colors.ink}
              />
              <AppText
                variant={on ? 'bodySSemibold' : 'bodyS'}
                align="center"
                style={on ? styles.tileLabelOn : undefined}
              >
                {t(`partner.trade.trades.${tr.id}`)}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.group}>
        <AppText variant="bodySemibold">
          {t('partner.trade.experience')}
        </AppText>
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

      <TextField
        partner
        label={t('partner.trade.area')}
        helper={t('partner.trade.areaHelper')}
        placeholder={t('partner.trade.areaPlaceholder')}
        value={area}
        onChangeText={setArea}
        autoCapitalize="words"
        maxLength={120}
      />

      {error ? (
        <Banner tone="danger" message={error} testID="trade-error" />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: {
    flexBasis: '31.5%',
    flexGrow: 1,
    minHeight: 76,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    padding: 6,
  },
  tileOn: {
    borderWidth: 3,
    borderColor: colors.leaf,
    backgroundColor: colors.leafSoft,
    padding: 4,
  },
  tileLabelOn: { fontFamily: 'Hind-Bold' },
  group: { gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
