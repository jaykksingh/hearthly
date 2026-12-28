import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText, Icon } from '@/shared/components';
import { colors, radius } from '@/shared/theme';

/**
 * Thumbnail placeholder for a photo (no real media in the UI-only build):
 * soft tinted tile with a camera overlay and an optional caption. With
 * `onPress` it is a tappable tile (zoom or remove).
 */
export default function PhotoTile({
  size = 76,
  fill,
  label,
  caption,
  onPress,
  testID,
}: {
  size?: number;
  /** Fill the width of the parent instead of a fixed square. */
  fill?: boolean;
  label: string;
  caption?: string;
  onPress?: () => void;
  testID?: string;
}) {
  const body = (
    <View
      style={[
        styles.tile,
        fill ? styles.fill : { width: size, height: size },
      ]}
    >
      <View style={styles.overlay}>
        <Icon name="photo" size={fill ? 26 : 20} color={colors.textMuted} />
      </View>
      {caption ? (
        <View style={styles.caption}>
          <AppText variant="smallSemibold" color={colors.textMuted}>
            {caption}
          </AppText>
        </View>
      ) : null}
    </View>
  );
  if (!onPress) {
    return (
      <View testID={testID} accessibilityLabel={label} accessibilityRole="image">
        {body}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="imagebutton"
      accessibilityLabel={label}
      onPress={onPress}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.indigoSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fill: { alignSelf: 'stretch', height: 170, borderRadius: radius.card },
  overlay: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  caption: {
    position: 'absolute',
    bottom: 8,
    backgroundColor: colors.white,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
});
