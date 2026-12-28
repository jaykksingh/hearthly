import { colors, resolveTextStyle, size, type } from '@/shared/theme';

describe('tokens match DESIGN_SPEC', () => {
  it('has the exact colour values', () => {
    expect(colors.ink).toBe('#1B1F3B');
    expect(colors.marigold).toBe('#E8930C');
    expect(colors.leaf).toBe('#2C7A57');
    expect(colors.rose).toBe('#B1305A');
    expect(colors.scrim).toBe('rgba(27,31,59,0.5)');
    expect(colors.marigoldPressed).toBe('#D4850A');
    expect(colors.leafPressed).toBe('#24664A');
  });
  it('has the exact sizes', () => {
    expect(size).toMatchObject({
      touch: 44,
      buttonCustomer: 56,
      buttonPartner: 60,
      buttonSecondary: 48,
      input: 56,
      chip: 44,
    });
  });
  it('has the type scale', () => {
    expect(type.displayXL).toMatchObject({ size: 40, line: 44 });
    expect(type.heroQuestion).toMatchObject({ size: 28, line: 32 });
    expect(type.body).toMatchObject({ size: 16, line: 24 });
    expect(type.price.family).toBe('Baloo2-ExtraBold');
  });
});

describe('Devanagari rules (PLT-I18N-03)', () => {
  it('raises line height to at least 1.3 x size', () => {
    const m = resolveTextStyle(type.heroQuestion, true);
    expect(m.lineHeight).toBeGreaterThanOrEqual(28 * 1.3);
  });
  it('never uppercases or letter-spaces Devanagari', () => {
    const m = resolveTextStyle(type.eyebrow, true);
    expect(m.textTransform).toBeUndefined();
    expect(m.letterSpacing).toBeUndefined();
  });
  it('keeps eyebrow uppercase and spaced for Latin', () => {
    const m = resolveTextStyle(type.eyebrow, false);
    expect(m.textTransform).toBe('uppercase');
    expect(m.letterSpacing).toBeCloseTo(0.96);
  });
});
