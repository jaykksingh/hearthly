import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { AppText, Icon } from '@/shared/components';
import { colors, radius } from '@/shared/theme';

/**
 * Photo tile for bills. Shows the picture when there is a local uri, and a
 * thumbnail-style placeholder (paper with text lines) when there is no real
 * media yet, so the screen looks like the mockup either way.
 */
export function PhotoTile({
  uri,
  height = 190,
  label,
  testID,
}: {
  uri?: string | null;
  height?: number;
  label?: string;
  testID?: string;
}) {
  if (uri) {
    return (
      <Image
        testID={testID}
        source={{ uri }}
        style={[styles.photo, { height }]}
        accessibilityLabel={label}
      />
    );
  }
  const small = height < 80;
  return (
    <View
      testID={testID}
      accessibilityLabel={label}
      style={[styles.photo, styles.placeholder, { height }]}
    >
      <View style={[styles.paper, small && styles.paperSmall]}>
        <View style={styles.line} />
        <View style={[styles.line, styles.lineShort]} />
        <View style={styles.line} />
        {small ? null : <View style={[styles.line, styles.lineShort]} />}
      </View>
      {small ? null : (
        <View style={styles.camera}>
          <Icon name="photo" size={18} color={colors.textMuted} />
          {label ? (
            <AppText variant="small" color={colors.textMuted}>
              {label}
            </AppText>
          ) : null}
        </View>
      )}
    </View>
  );
}

/**
 * Training video thumbnail: dark tile, round play overlay, duration chip and
 * a progress bar. No real media; the tile is the whole player for now.
 */
export function VideoTile({
  duration,
  progressPct = 0,
  label,
  testID,
}: {
  duration?: string;
  progressPct?: number;
  label: string;
  testID?: string;
}) {
  return (
    <View
      testID={testID}
      accessibilityRole="image"
      accessibilityLabel={label}
      style={styles.video}
    >
      <View style={styles.play}>
        <Icon name="play" size={26} color={colors.ink} />
      </View>
      {duration ? (
        <View style={styles.duration}>
          <AppText variant="small" color={colors.white}>
            {duration}
          </AppText>
        </View>
      ) : null}
      {progressPct > 0 ? (
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${progressPct}%` }]} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  photo: { borderRadius: 14, width: '100%' },
  placeholder: {
    backgroundColor: colors.indigoSoft,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    overflow: 'hidden',
  },
  paper: {
    width: '46%',
    gap: 6,
    padding: 12,
    borderRadius: 6,
    backgroundColor: colors.white,
  },
  paperSmall: { width: '70%', padding: 6, gap: 3 },
  line: { height: 4, borderRadius: 2, backgroundColor: colors.border },
  lineShort: { width: '60%' },
  camera: { alignItems: 'center', gap: 2 },
  video: {
    height: 176,
    borderRadius: radius.card,
    backgroundColor: colors.darkSurface,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  play: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  duration: {
    position: 'absolute',
    right: 10,
    bottom: 14,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  track: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 5,
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  fill: { height: 5, backgroundColor: colors.marigold },
});
