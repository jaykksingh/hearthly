import {
  EXPERIENCE,
  experienceIdFor,
  isValidUpiFormat,
} from '@/features/partner/trade';

describe('UPI format', () => {
  it('accepts name@bank', () => {
    expect(isValidUpiFormat('ramesh@okbank')).toBe(true);
    expect(isValidUpiFormat('98110.22334@paytm')).toBe(true);
  });
  it('rejects malformed ids', () => {
    expect(isValidUpiFormat('ramesh')).toBe(false);
    expect(isValidUpiFormat('@bank')).toBe(false);
    expect(isValidUpiFormat('a b@bank')).toBe(false);
    expect(isValidUpiFormat('ramesh@')).toBe(false);
  });
});

describe('experience ranges', () => {
  it('maps years back to the range chip', () => {
    expect(experienceIdFor(null)).toBeNull();
    expect(experienceIdFor(0)).toBe('lt1');
    expect(experienceIdFor(2)).toBe('y1_3');
    expect(experienceIdFor(5)).toBe('y5_10');
    expect(experienceIdFor(30)).toBe('gt10');
  });
  it('round-trips each range', () => {
    EXPERIENCE.forEach(e => expect(experienceIdFor(e.years)).toBe(e.id));
  });
});
