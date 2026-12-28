import type { UpiApp } from '../job/types';

/** name@bank: letters, digits, dot, dash, underscore, then a bank handle. */
export const isValidUpiId = (v: string) =>
  /^[a-zA-Z0-9._-]{2,}@[a-zA-Z][a-zA-Z0-9.-]{1,}$/.test(v.trim());

export const totalWithTip = (subtotalPaise: number, tipPaise: number) =>
  subtotalPaise + tipPaise;

export const UPI_APPS: { id: UpiApp; name: string }[] = [
  { id: 'phonepe', name: 'PhonePe' },
  { id: 'gpay', name: 'Google Pay' },
  { id: 'paytm', name: 'Paytm' },
  { id: 'bhim', name: 'BHIM' },
  { id: 'other', name: '' },
];

/** i18n key (under custJob.pay.err) for a failed payment. */
export function payErrorKey(e: unknown): string {
  const code = (e as { code?: string } | null)?.code;
  if (code === 'PAYMENT_FAILED') {
    return 'failed';
  }
  if (code === 'UPI_INVALID') {
    return 'upiInvalid';
  }
  return 'generic';
}
