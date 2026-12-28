import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText, Icon } from '@/shared/components';
import { colors, radius } from '@/shared/theme';
import { routeProgress } from './logic';

const START = { x: 36, y: 112 };
const END = { x: 262, y: 56 };

/**
 * Live map placeholder (no map SDK in the UI phase): roads, a dashed route,
 * the worker dot moving towards the pin, and the ETA chip.
 */
export default function MapPlaceholder({
  minutes,
  distanceKm,
  destination,
  arrived,
}: {
  minutes: number;
  distanceKm: number;
  destination: string;
  arrived?: boolean;
}) {
  const { t } = useTranslation();
  const p = arrived ? 1 : routeProgress(minutes);
  const dx = END.x - START.x;
  const dy = END.y - START.y;
  const len = Math.sqrt(dx * dx + dy * dy);
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const dot = { x: START.x + dx * p, y: START.y + dy * p };
  return (
    <View
      testID="map-placeholder"
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('custJob.track.mapLabel', { km: distanceKm })}
      style={styles.map}
    >
      <View style={[styles.road, styles.roadV]} />
      <View style={[styles.road, styles.roadH]} />
      <View
        style={[
          styles.route,
          {
            left: START.x,
            top: START.y,
            width: len,
            transform: [{ rotate: `${angle}deg` }],
          },
        ]}
      />
      <View
        testID="map-worker"
        style={[styles.worker, { left: dot.x - 13, top: dot.y - 13 }]}
      />
      <View style={[styles.pin, { left: END.x - 20, top: END.y - 36 }]}>
        <Icon name="location" size={30} color={colors.ink} filled />
        <View style={styles.pinLabel}>
          <AppText variant="smallSemibold">{destination}</AppText>
        </View>
      </View>
      <View style={styles.eta}>
        <AppText variant="sectionTitleS" tabular>
          {arrived ? t('custJob.track.here') : t('custJob.track.etaMin', { count: minutes })}
        </AppText>
        <AppText variant="small" color={colors.textMuted}>
          {arrived ? t('custJob.track.atDoor') : t('custJob.track.away', { km: distanceKm })}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  map: {
    height: 170,
    borderRadius: radius.card,
    overflow: 'hidden',
    backgroundColor: colors.indigoSoft,
    borderWidth: 1,
    borderColor: colors.border,
  },
  road: { position: 'absolute', backgroundColor: colors.white },
  roadV: { left: '47%', width: 10, top: 0, bottom: 0 },
  roadH: { top: '58%', height: 10, left: 0, right: 0 },
  route: {
    position: 'absolute',
    height: 0,
    borderTopWidth: 3,
    borderStyle: 'dashed',
    borderColor: colors.marigoldText,
    transformOrigin: 'left center',
  },
  worker: {
    position: 'absolute',
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.marigold,
    borderWidth: 3,
    borderColor: colors.white,
  },
  pin: { position: 'absolute', alignItems: 'center', gap: 2 },
  pinLabel: {
    backgroundColor: colors.white,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  eta: {
    position: 'absolute',
    left: 12,
    bottom: 12,
    backgroundColor: colors.white,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
});
