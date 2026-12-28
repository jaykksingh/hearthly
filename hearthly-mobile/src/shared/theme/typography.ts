// DESIGN_SPEC 1.2. Baloo 2 (600/700/800) for titles, prices and big numbers;
// Hind (400/500/600/700) for everything else. React Native cannot synthesise
// weights for custom fonts, so every weight is its own family name and no
// style sets `fontWeight` next to a custom family.
export const fonts = {
  display: {
    semibold: 'Baloo2-SemiBold',
    bold: 'Baloo2-Bold',
    extrabold: 'Baloo2-ExtraBold',
  },
  body: {
    regular: 'Hind-Regular',
    medium: 'Hind-Medium',
    semibold: 'Hind-SemiBold',
    bold: 'Hind-Bold',
  },
} as const;

export type TypeToken = {
  family: string;
  size: number;
  line: number;
  uppercase?: boolean;
  letterSpacingEm?: number;
};

export const type = {
  displayXL: { family: fonts.display.extrabold, size: 40, line: 44 },
  displayL: { family: fonts.display.extrabold, size: 34, line: 38 },
  pageTitle: { family: fonts.display.bold, size: 30, line: 36 },
  heroQuestion: { family: fonts.display.bold, size: 28, line: 32 },
  price: { family: fonts.display.extrabold, size: 24, line: 28 },
  screenTitle: { family: fonts.display.bold, size: 22, line: 26 },
  sectionTitle: { family: fonts.display.bold, size: 20, line: 24 },
  sectionTitleS: { family: fonts.display.bold, size: 18, line: 24 },
  bodyL: { family: fonts.body.regular, size: 17, line: 24 },
  bodyLBold: { family: fonts.body.bold, size: 17, line: 24 },
  body: { family: fonts.body.regular, size: 16, line: 24 },
  bodySemibold: { family: fonts.body.semibold, size: 16, line: 24 },
  bodyS: { family: fonts.body.regular, size: 15, line: 22 },
  bodySSemibold: { family: fonts.body.semibold, size: 15, line: 22 },
  caption: { family: fonts.body.regular, size: 14, line: 20 },
  captionSemibold: { family: fonts.body.semibold, size: 14, line: 20 },
  small: { family: fonts.body.regular, size: 13, line: 18 },
  smallSemibold: { family: fonts.body.semibold, size: 13, line: 18 },
  smallBold: { family: fonts.body.bold, size: 13, line: 18 },
  eyebrow: {
    family: fonts.body.bold,
    size: 12,
    line: 16,
    uppercase: true,
    letterSpacingEm: 0.08,
  },
} as const satisfies Record<string, TypeToken>;

export type TypeName = keyof typeof type;

/** Devanagari block U+0900..U+097F. */
const DEVANAGARI = /[ऀ-ॿ]/;
export const hasDevanagari = (s: string) => DEVANAGARI.test(s);

/** PLT-I18N-03: Devanagari needs at least 1.3 line height. */
export const DEVANAGARI_MIN_LINE_RATIO = 1.3;

export type TextMetrics = {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing?: number;
  textTransform?: 'uppercase';
};

/**
 * Resolve a type token to RN text style values. When `devanagari` is true the
 * line height is raised to at least 1.3 x size and uppercase / letter spacing
 * are dropped (PLT-I18N-03). Eyebrow style is therefore English only.
 */
export function resolveTextStyle(
  token: TypeToken,
  devanagari: boolean,
): TextMetrics {
  const out: TextMetrics = {
    fontFamily: token.family,
    fontSize: token.size,
    lineHeight: token.line,
  };
  if (devanagari) {
    // Android measures the Devanagari runs of the Hind SemiBold and Bold
    // files narrower than it draws them, so the last word of a label wraps
    // and is clipped (seen on the emulator: "आगे बढ़ें", "चरण 3 / 4").
    // Hind Medium measures correctly; Baloo 2 headings keep their weight.
    if (out.fontFamily === 'Hind-Bold' || out.fontFamily === 'Hind-SemiBold') {
      out.fontFamily = 'Hind-Medium';
    }
    out.lineHeight = Math.max(
      token.line,
      Math.ceil(token.size * DEVANAGARI_MIN_LINE_RATIO),
    );
    return out;
  }
  if (token.uppercase) {
    out.textTransform = 'uppercase';
  }
  if (token.letterSpacingEm) {
    out.letterSpacing = token.letterSpacingEm * token.size;
  }
  return out;
}
