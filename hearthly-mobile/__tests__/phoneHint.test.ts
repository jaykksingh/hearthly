import { NativeModules, Platform } from 'react-native';
import { normalizeIndianPhone, requestPhoneHint } from '@/shared/lib/phoneHint';

const native = NativeModules.PhoneNumberHint as {
  requestPhoneNumberHint: jest.Mock;
};

describe('normalizeIndianPhone', () => {
  it.each([
    ['+919876543210', '9876543210'],
    ['+91 98765 43210', '9876543210'],
    ['+91-98765-43210', '9876543210'],
    ['09876543210', '9876543210'],
    ['98765 43210', '9876543210'],
    ['919876543210', '9876543210'],
  ])('normalises %s', (input, out) => {
    expect(normalizeIndianPhone(input)).toBe(out);
  });

  it.each([
    ['+14155552671'],
    ['+441234567890'],
    ['+91 12345 67890'],
    ['+9198765'],
    ['abc'],
    [''],
  ])('rejects %s', input => {
    expect(normalizeIndianPhone(input)).toBeNull();
  });

  it('returns null for null/undefined', () => {
    expect(normalizeIndianPhone(null)).toBeNull();
    expect(normalizeIndianPhone(undefined)).toBeNull();
  });
});

describe('requestPhoneHint', () => {
  beforeEach(() => {
    Platform.OS = 'android';
    native.requestPhoneNumberHint.mockReset();
  });

  it('returns the normalised number on Android', async () => {
    native.requestPhoneNumberHint.mockResolvedValue('+919876543210');
    await expect(requestPhoneHint()).resolves.toBe('9876543210');
  });

  it('returns null on iOS without calling native', async () => {
    Platform.OS = 'ios';
    await expect(requestPhoneHint()).resolves.toBeNull();
    expect(native.requestPhoneNumberHint).not.toHaveBeenCalled();
  });

  it('returns null when the module is missing', async () => {
    const saved = NativeModules.PhoneNumberHint;
    delete NativeModules.PhoneNumberHint;
    await expect(requestPhoneHint()).resolves.toBeNull();
    NativeModules.PhoneNumberHint = saved;
  });

  it('returns null on dismissal or native error', async () => {
    native.requestPhoneNumberHint.mockResolvedValueOnce(null);
    await expect(requestPhoneHint()).resolves.toBeNull();
    native.requestPhoneNumberHint.mockRejectedValueOnce(new Error('boom'));
    await expect(requestPhoneHint()).resolves.toBeNull();
  });
});
