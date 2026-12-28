// Design tokens from docs/DESIGN_SPEC.md section 1.1. Do not add raw hex
// values in screens or components; add a token here instead.
export const colors = {
  ink: '#1B1F3B',
  textMuted: '#565C7E',
  bg: '#F5F6FB',
  surface: '#FFFFFF',
  border: '#DCDFEC',
  indigoSoft: '#E7E9F6',
  darkSurface: '#2B3054',
  onDarkMuted: '#C9CCE3',
  marigold: '#E8930C',
  marigoldText: '#9A5800',
  marigoldSoft: '#FDF0DA',
  onDarkMarigold: '#F7BC55',
  leaf: '#2C7A57',
  leafText: '#1F5E42',
  leafSoft: '#E2F2EA',
  onDarkLeaf: '#5CC497',
  rose: '#B1305A',
  roseText: '#8E2448',
  roseSoft: '#FBE5EC',
  scrim: 'rgba(27,31,59,0.5)',
  // Extra values the spec names in its text rather than in the table.
  white: '#FFFFFF',
  marigoldPressed: '#D4850A',
  leafPressed: '#24664A',
  chipUnavailableText: '#9A9EB8',
} as const;

/**
 * The app's bars (top navigation bar and customer tab bar) use the brand ink,
 * like Welcome, with white and soft-marigold content.
 */
export const barColors = {
  background: colors.ink,
  foreground: colors.white,
  muted: colors.onDarkMuted,
  accent: colors.onDarkMarigold,
  /** Step progress track and dividers on the bar. */
  track: colors.darkSurface,
} as const;

export type ColorToken = keyof typeof colors;
