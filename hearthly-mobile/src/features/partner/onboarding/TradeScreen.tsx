import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  ChoiceChip,
  Icon,
  PrimaryButton,
  Screen,
  StickyFooter,
  TextField,
  Title,
} from '@/shared/components';
import { colors, radius, spacing } from '@/shared/theme';
import type { PartnerOnboardingParamList, Trade } from '@/types';
import { PartnerStepHeader } from '../PartnerStepHeader';
import { partnerClip } from '../clips';
import { EXPERIENCE, ExperienceId, TRADES } from '../trade';

/** P03: trade, experience and work area. Nothing selected blocks Continue. */
export default function TradeScreen({
  navigation,
}: NativeStackScreenProps<PartnerOnboardingParamList, 'Trade'>) {
  const { t } = useTranslation();
  const [trade, setTrade] = useState<Trade | null>(null);
  const [exp, setExp] = useState<ExperienceId | null>(null);
  const [area, setArea] = useState('');

  const ready = !!trade && !!exp && area.trim().length > 0;

  const next = () => {
    if (ready) {
      navigation.navigate('Identity');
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
            onPress={next}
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
      />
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
