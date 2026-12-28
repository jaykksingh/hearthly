import { createHash } from 'node:crypto';
import type { Logger } from '../http/logger.js';
import { ProviderError, type Providers } from './types.js';

/** Stub behaviour from API_CONTRACT_M1.md (PROVIDER_MODE=stub). */
export const STUB = {
  testWorkerName: 'Test Worker',
  aadhaarLast4: '4821',
  mismatchedUpiName: 'Someone Else',
} as const;

const digest = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 16);

export function createStubProviders(logger: Logger): Providers {
  return {
    mode: 'stub',
    sms: {
      async send(to, message) {
        // Only that an SMS would have gone out: never its text, which may hold a code.
        logger.info('sms (stub, not sent)', {
          to: `${to.slice(0, 5)}•••${to.slice(-3)}`,
          length: message.length,
        });
      },
    },
    email: {
      // Without SMTP_URL nothing reaches an inbox; invites refuse instead (see deliverable).
      deliverable: false,
      async send({ to, subject }) {
        // Never the text: it can hold a one-time link (staff invites).
        const [user = '', domain = ''] = to.split('@');
        logger.info('email (stub, not sent)', { to: `${user.slice(0, 2)}•••@${domain}`, subject });
      },
    },
    digilocker: {
      async start(userId) {
        const state = digest(`${userId}:${Date.now()}`);
        return {
          redirect_url: `https://digilocker.stub.hearthly.local/authorize?state=${state}`,
          state,
        };
      },
      async complete({ state, code, profileName }) {
        // Test hook: code "fail" gives KYC_FAILED; any other code completes.
        if (code === 'fail') {
          throw new ProviderError(
            'digilocker',
            'kyc_failed',
            'DigiLocker did not complete (stub).',
          );
        }
        return {
          name: profileName?.trim() || STUB.testWorkerName,
          aadhaar_last4: STUB.aadhaarLast4,
          reference: `stub-${digest(`${state}:${code}`)}`,
        };
      },
    },
    faceMatch: {
      async compare({ selfiePath }) {
        // Test hook: a path containing "nomatch" fails the match.
        return selfiePath.includes('nomatch') ? 'not_matched' : 'matched';
      },
    },
    upi: {
      async resolveName({ upiId, kycName }) {
        // Test hook: an ID starting with "mismatch" resolves to a different name.
        return {
          name: upiId.toLowerCase().startsWith('mismatch') ? STUB.mismatchedUpiName : kycName,
        };
      },
    },
  };
}
