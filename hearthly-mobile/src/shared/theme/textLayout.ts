import type { TextStyle } from 'react-native';

/**
 * Vertical metrics of the bundled fonts (units per 1000, from the TTF files in
 * assets/fonts; __tests__/textLayout.test.ts checks them against the files).
 * Hind and Baloo 2 have a tall ascent and a deep descent (1.6 em in total), so
 * the natural line is much taller than our type tokens' line heights.
 *
 * Why it matters: when a Text's lineHeight is SMALLER than the font's natural
 * line, the platforms place the glyphs differently (React Native source):
 * - Android (CustomLineHeightSpan) removes the difference evenly above and
 *   below, like CSS, so the glyphs stay near the middle.
 * - iOS (RCTAttributedTextUtils) adds no baseline offset in that case, and
 *   TextKit keeps the descent and cuts from the top, so the glyphs sit high.
 * With the natural line height both platforms put the baseline at the ascent.
 * Use these helpers for single-line text that must line up with a box, an
 * icon or a checkbox.
 */
export const FONT_METRICS = {
  'Hind-Regular': {
    ascent: 1055,
    descent: 546,
    digitCenter: 331,
    capCenter: 337,
    xCenter: 254,
  },
  'Hind-Medium': {
    ascent: 1055,
    descent: 546,
    digitCenter: 329,
    capCenter: 337,
    xCenter: 254,
  },
  'Hind-SemiBold': {
    ascent: 1055,
    descent: 546,
    digitCenter: 326,
    capCenter: 337,
    xCenter: 254,
  },
  'Hind-Bold': {
    ascent: 1055,
    descent: 546,
    digitCenter: 324,
    capCenter: 337,
    xCenter: 254,
  },
  'Baloo2-SemiBold': {
    ascent: 1078,
    descent: 524,
    digitCenter: 304,
    capCenter: 304,
    xCenter: 236,
  },
  'Baloo2-Bold': {
    ascent: 1078,
    descent: 524,
    digitCenter: 304,
    capCenter: 304,
    xCenter: 238,
  },
  'Baloo2-ExtraBold': {
    ascent: 1078,
    descent: 524,
    digitCenter: 304,
    capCenter: 304,
    xCenter: 241,
  },
} as const;

export type FontFamily = keyof typeof FONT_METRICS;

/**
 * Which glyphs to centre: digits (codes, phone numbers), capitals, or mixed
 * text (halfway between the lowercase and the capital centres, which is where
 * the eye puts the middle of a word).
 */
export type GlyphBand = 'digits' | 'caps' | 'text';

const bandCenter = (f: FontFamily, band: GlyphBand) => {
  const m = FONT_METRICS[f];
  return band === 'digits'
    ? m.digitCenter
    : band === 'caps'
    ? m.capCenter
    : (m.xCenter + m.capCenter) / 2;
};

/** The font's own line (ascent + descent), in px. */
export const fontLineHeight = (f: FontFamily, size: number) =>
  ((FONT_METRICS[f].ascent + FONT_METRICS[f].descent) / 1000) * size;

/** A line height neither platform compresses: the natural one, rounded up. */
export const naturalLineHeight = (f: FontFamily, size: number) =>
  Math.ceil(fontLineHeight(f, size) - 0.001);

/**
 * Where a platform draws the middle of a glyph band, in px from the top of a
 * one-line Text box of the given lineHeight (a model of the React Native rules
 * described above).
 */
export function glyphCenterY(
  platform: 'ios' | 'android',
  f: FontFamily,
  size: number,
  lineHeight: number,
  band: GlyphBand,
): number {
  const m = FONT_METRICS[f];
  const ascent = (m.ascent / 1000) * size;
  const descent = (m.descent / 1000) * size;
  const natural = ascent + descent;
  let baseline: number;
  if (platform === 'android' || lineHeight >= natural) {
    // Half the difference above, half below (iOS: the baseline offset does it).
    baseline = ascent + (lineHeight - natural) / 2;
  } else {
    // iOS, compressed line: the descent is kept at the bottom.
    baseline = lineHeight - descent;
  }
  return baseline - (bandCenter(f, band) / 1000) * size;
}

/**
 * Style for one line of text that is centred in a fixed-height box (OTP digit,
 * a prefix cell): natural line height, no Android font padding, and a small
 * shift so the chosen glyphs sit exactly in the middle on both platforms.
 */
export function centeredLine(
  f: FontFamily,
  size: number,
  band: GlyphBand,
): TextStyle {
  const lineHeight = naturalLineHeight(f, size);
  const shift = lineHeight / 2 - glyphCenterY('ios', f, size, lineHeight, band);
  return {
    fontFamily: f,
    fontSize: size,
    lineHeight,
    includeFontPadding: false,
    textAlignVertical: 'center',
    transform: [{ translateY: Math.round(shift * 2) / 2 }],
  };
}

/**
 * How far down a square marker (checkbox, radio, icon) of `boxSize` must start
 * so its middle lines up with the first line of text set in `f` at `size` with
 * the natural line height.
 */
export function markerOffset(f: FontFamily, size: number, boxSize: number) {
  const lineHeight = naturalLineHeight(f, size);
  return Math.max(
    0,
    Math.round(glyphCenterY('ios', f, size, lineHeight, 'text') - boxSize / 2),
  );
}
