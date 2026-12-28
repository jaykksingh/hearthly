import {
  formatCountdown,
  formatDate,
  formatMoney,
  formatPhone,
  formatPhoneInput,
  formatTime,
  isValidIndianMobile,
  maskAadhaar,
  maskPhone,
  nationalDigits,
  toE164,
} from '@/shared/format';

describe('formatMoney', () => {
  it('groups in the Indian style with no decimals', () => {
    expect(formatMoney(249)).toBe('₹249');
    expect(formatMoney(10800)).toBe('₹10,800');
    expect(formatMoney(125000)).toBe('₹1,25,000');
    expect(formatMoney(0)).toBe('₹0');
  });
  it('shows decimals only when paise exist', () => {
    expect(formatMoney(249.5)).toBe('₹249.50');
    expect(formatMoney(1250.25)).toBe('₹1,250.25');
  });
  it('handles negatives', () => {
    expect(formatMoney(-1500)).toBe('-₹1,500');
  });
});

describe('formatDate / formatTime (IST)', () => {
  it('formats English month-name dates', () => {
    expect(formatDate('2026-11-02T04:00:00Z')).toBe('Mon, Nov 2');
  });
  it('formats Hindi dates', () => {
    expect(formatDate('2026-10-31T04:00:00Z', 'hi')).toBe('शनि, 31 अक्टूबर');
  });
  it('rolls the date over at IST midnight', () => {
    // 19:00 UTC on Nov 1 is 00:30 IST on Nov 2.
    expect(formatDate('2026-11-01T19:00:00Z')).toBe('Mon, Nov 2');
  });
  it('formats times in IST', () => {
    expect(formatTime('2026-11-02T01:30:00Z')).toBe('7:00 AM');
    expect(formatTime('2026-11-02T08:15:00Z')).toBe('1:45 PM');
    expect(formatTime('2026-11-01T18:30:00Z')).toBe('12:00 AM');
  });
  it('formats Hindi times with a day-part word', () => {
    expect(formatTime('2026-11-02T01:30:00Z', 'hi')).toBe('सुबह 7:00');
    expect(formatTime('2026-11-02T13:00:00Z', 'hi')).toBe('शाम 6:30');
  });
  it('formats countdowns', () => {
    expect(formatCountdown(24)).toBe('0:24');
    expect(formatCountdown(900)).toBe('15:00');
    expect(formatCountdown(-3)).toBe('0:00');
  });
});

describe('phone helpers', () => {
  it('formats input as 5 + 5', () => {
    expect(formatPhoneInput('9876543210')).toBe('98765 43210');
    expect(formatPhoneInput('98765')).toBe('98765');
    expect(formatPhoneInput('987654')).toBe('98765 4');
    expect(formatPhoneInput('98765 43210 999')).toBe('98765 43210');
  });
  it('strips country code and leading zero on paste', () => {
    expect(nationalDigits('+91 98765 43210')).toBe('9876543210');
    expect(nationalDigits('09876543210')).toBe('9876543210');
  });
  it('validates Indian mobiles (10 digits, starts 6-9)', () => {
    expect(isValidIndianMobile('98765 43210')).toBe(true);
    expect(isValidIndianMobile('6000000000')).toBe(true);
    expect(isValidIndianMobile('5876543210')).toBe(false);
    expect(isValidIndianMobile('987654321')).toBe(false);
    expect(isValidIndianMobile('')).toBe(false);
  });
  it('builds E.164 and display forms', () => {
    expect(toE164('98765 43210')).toBe('+919876543210');
    expect(formatPhone('9876543210')).toBe('+91 98765 43210');
  });
  it('masks phones for admin-style display', () => {
    expect(maskPhone('9876543210')).toBe('+91 98••• ••210');
  });
  it('only ever shows the last four Aadhaar digits', () => {
    expect(maskAadhaar('XXXX XXXX 4821')).toBe('XXXX XXXX 4821');
    expect(maskAadhaar('123456784821')).toBe('XXXX XXXX 4821');
    expect(maskAadhaar(null)).toBe('XXXX XXXX XXXX');
  });
});
