import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  AppText,
  Card,
  EmptyState,
  Icon,
  ListenButton,
  PrimaryButton,
  Screen,
  StatusPill,
  StickyFooter,
  Title,
  TopBar,
} from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { formatPaise } from '@/shared/format';
import { formatTime } from '@/shared/format/datetime';
import { colors } from '@/shared/theme';
import type { PartnerStackParamList } from '@/types';
import { regularClients } from './data';
import { clockToIso, scheduleGrid } from './logic';
import type { RegularClientsView } from './types';

type Nav = NativeStackNavigationProp<PartnerStackParamList>;

/** P20: regular clients of a cook, weekly schedule and monthly earnings (PAR-GRO-01). */
export default function RegularClientsScreen() {
  const { t } = useTranslation();
  const nav = useNavigation<Nav>();
  return (
    <Screen
      scroll
      gap={14}
      testID="regular-screen"
      header={
        <TopBar
          onBack={() => nav.goBack()}
          backLabel={t('common.back')}
          right={
            <ListenButton
              label={t('common.listen')}
              accessibilityLabel={t('partnerEarn.regular.listen')}
            />
          }
        />
      }
      footer={
        <StickyFooter>
          <PrimaryButton
            variant="partner"
            title={t('partnerEarn.regular.leave')}
            onPress={() => nav.navigate('Availability')}
            testID="tell-leave"
          />
        </StickyFooter>
      }
    >
      <RegularClientsBody data={regularClients} />
    </Screen>
  );
}

export function RegularClientsBody({ data }: { data: RegularClientsView }) {
  const { t } = useTranslation();
  const { lang, tx } = useLang();
  const grid = scheduleGrid(data.clients);
  return (
    <>
      <Title>{t('partnerEarn.regular.title')}</Title>
      <View style={styles.hero}>
        <View style={styles.flex}>
          <AppText variant="caption" color={colors.onDarkMuted}>
            {t('partnerEarn.regular.monthLabel')}
          </AppText>
          <AppText
            variant="displayL"
            color={colors.onDarkMarigold}
            tabular
            testID="regular-month"
          >
            {formatPaise(data.month_paise)}
          </AppText>
        </View>
        <AppText variant="small" color={colors.onDarkMuted} align="right">
          {t('partnerEarn.regular.clientsCount', {
            count: data.clients.length,
          })}
          {'\n'}
          {t('partnerEarn.regular.payoutDay', { day: data.payout_day })}
        </AppText>
      </View>

      {data.clients.length === 0 ? (
        <EmptyState icon="cook" message={t('partnerEarn.regular.empty')} />
      ) : (
        <>
          <Card style={styles.grid} testID="schedule-grid">
            <View style={styles.gridRow}>
              <View style={styles.rowLabel} />
              {[0, 1, 2, 3, 4, 5, 6].map(d => (
                <AppText
                  key={d}
                  variant="smallBold"
                  color={colors.textMuted}
                  align="center"
                  style={styles.cell}
                  numberOfLines={1}
                >
                  {t(`partnerEarn.regular.d${d}`)}
                </AppText>
              ))}
            </View>
            {grid.map(row => (
              <View key={row.slot} style={styles.gridRow}>
                <AppText variant="smallSemibold" style={styles.rowLabel}>
                  {t(`partnerEarn.regular.${row.slot}`)}
                </AppText>
                {row.cells.map((c, d) => (
                  <View
                    key={d}
                    style={[
                      styles.cell,
                      styles.slotCell,
                      {
                        backgroundColor: !c
                          ? colors.indigoSoft
                          : row.slot === 'morning'
                          ? colors.leafSoft
                          : colors.marigoldSoft,
                      },
                    ]}
                  >
                    <AppText
                      variant="smallBold"
                      numberOfLines={1}
                      align="center"
                      color={
                        !c
                          ? colors.textMuted
                          : row.slot === 'morning'
                          ? colors.leafText
                          : colors.marigoldText
                      }
                    >
                      {c ? tx(c.short_name) : t('partnerEarn.regular.free')}
                    </AppText>
                  </View>
                ))}
              </View>
            ))}
          </Card>

          {data.clients.map(c => (
            <Card key={c.id} style={styles.client} testID={`client-${c.id}`}>
              <View style={styles.between}>
                <AppText variant="bodyLBold" style={styles.flex}>
                  {tx(c.name)}
                </AppText>
                <StatusPill
                  tone={c.frequency === 'daily' ? 'success' : 'warning'}
                  label={t(
                    `partnerEarn.regular.${
                      c.frequency === 'daily' ? 'daily' : 'weekdays'
                    }`,
                  )}
                />
              </View>
              <AppText variant="bodyS" color={colors.textMuted}>
                {t('partnerEarn.regular.slot', {
                  start: formatTime(clockToIso(c.start), lang),
                  end: formatTime(clockToIso(c.end), lang),
                  address: tx(c.address),
                })}
              </AppText>
              {c.rate_per_hour_paise && c.month_paise ? (
                <AppText variant="bodySSemibold" color={colors.leafText}>
                  {t('partnerEarn.regular.rate', {
                    rate: formatPaise(c.rate_per_hour_paise),
                    month: formatPaise(c.month_paise),
                  })}
                </AppText>
              ) : null}
            </Card>
          ))}

          <View style={styles.sub}>
            <Icon name="verified" size={24} color={colors.leafText} />
            <AppText variant="body" color={colors.leafText} style={styles.flex}>
              {data.substitute_name
                ? t('partnerEarn.regular.substitute', {
                    name: data.substitute_name,
                  })
                : t('partnerEarn.regular.substituteGeneric')}
            </AppText>
          </View>
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  between: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  hero: {
    backgroundColor: colors.ink,
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 12,
  },
  grid: { gap: 4, paddingHorizontal: 8 },
  gridRow: { flexDirection: 'row', gap: 4, alignItems: 'stretch' },
  rowLabel: { width: 48 },
  cell: { flex: 1 },
  slotCell: {
    minHeight: 52,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 1,
  },
  client: { gap: 4 },
  sub: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
    backgroundColor: colors.leafSoft,
    borderColor: colors.leaf,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
  },
});
