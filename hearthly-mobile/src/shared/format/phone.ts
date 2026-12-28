/** Keep digits only. */
export const digitsOnly = (s: string) => s.replace(/\D/g, '');

/**
 * Normalise whatever the user typed or pasted into up to 10 national digits:
 * strips a leading +91 / 91 / 0 when the rest is long enough.
 */
export function nationalDigits(input: string): string {
  let d = digitsOnly(input);
  if (d.length > 10 && d.startsWith('91')) {
    d = d.slice(2);
  }
  if (d.length > 10 && d.startsWith('0')) {
    d = d.slice(1);
  }
  return d.slice(0, 10);
}

/** Input formatting for the field: "98765 43210" (5 + 5), partial allowed. */
export function formatPhoneInput(input: string): string {
  const d = nationalDigits(input);
  return d.length > 5 ? `${d.slice(0, 5)} ${d.slice(5)}` : d;
}

/** Indian mobile: 10 digits starting 6-9 (API: INVALID_PHONE). */
export function isValidIndianMobile(input: string): boolean {
  return /^[6-9]\d{9}$/.test(nationalDigits(input));
}

/** "+91 98765 43210" for display. */
export function formatPhone(input: string): string {
  const d = nationalDigits(input);
  return d ? `+91 ${formatPhoneInput(d)}` : '+91';
}

/** E.164 for the API: "+919876543210". */
export function toE164(input: string): string {
  return `+91${nationalDigits(input)}`;
}

/** Admin-style masking: "+91 98••• ••210". */
export function maskPhone(input: string): string {
  const d = nationalDigits(input);
  if (d.length !== 10) {
    return formatPhone(d);
  }
  return `+91 ${d.slice(0, 2)}••• ••${d.slice(7)}`;
}

/** Aadhaar is only ever shown as "XXXX XXXX 4821". */
export function maskAadhaar(input: string | null | undefined): string {
  const last4 = digitsOnly(input ?? '').slice(-4);
  return last4.length === 4 ? `XXXX XXXX ${last4}` : 'XXXX XXXX XXXX';
}
