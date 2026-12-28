import { createHash } from 'node:crypto';

/**
 * Keys for the auth_attempts counter. Emails (and phone numbers) are hashed so the table
 * never stores an address typed by someone without an account.
 */
export const lockKey = {
  password: (email: string) =>
    `password:${createHash('sha256').update(email.trim().toLowerCase()).digest('hex')}`,
  totp: (userId: string) => `totp:${userId}`,
  /** Wrong mobile OTP codes, per number (digits). Hashed like emails. */
  otp: (phoneDigits: string) => `otp:${createHash('sha256').update(phoneDigits).digest('hex')}`,
};
