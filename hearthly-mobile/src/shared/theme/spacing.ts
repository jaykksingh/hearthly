// DESIGN_SPEC 1.3. Scale: 4 6 8 10 12 14 16 18 20 (mobile gutter) 24 (sign-up
// gutter) 28 32 (admin side padding).
export const space = [4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 28, 32] as const;

export const spacing = {
  xs: 4,
  s6: 6,
  sm: 8,
  s10: 10,
  s12: 12,
  s14: 14,
  md: 16,
  s18: 18,
  gutter: 20,
  signupGutter: 24,
  lg: 24,
  s28: 28,
  xl: 32,
} as const;

export const radius = {
  admin: 8,
  segment: 9,
  sm: 10,
  md: 12,
  card: 14,
  sheet: 20,
  pill: 999,
} as const;

export const size = {
  touch: 44,
  buttonCustomer: 56,
  buttonPartner: 60,
  buttonSheet: 52,
  buttonSecondary: 48,
  buttonCompact: 44,
  input: 56,
  inputDense: 52,
  inputPartner: 60,
  chip: 44,
  filterChip: 40,
  segment: 40,
  segmentSignup: 44,
  otpBox: 56,
  otpBoxPartner: 60,
  topBar: 60,
} as const;

// shadowSm / shadowMd from the spec, as React Native style objects.
export const elevation = {
  shadowSm: {
    shadowColor: '#1B1F3B',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 1,
    elevation: 1,
  },
  shadowMd: {
    shadowColor: '#1B1F3B',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 3,
  },
} as const;
