import type { Logger } from '../http/logger.js';
import { createSmtpEmail } from './smtp.js';
import { createStubProviders } from './stub.js';
import type { Providers } from './types.js';

export * from './types.js';

/**
 * Builds the provider set for PROVIDER_MODE. `live` fails fast at boot until a vendor
 * adapter exists, rather than silently running stubs in an environment that expects real checks.
 */
export function createProviders(
  mode: 'stub' | 'live',
  logger: Logger,
  email: { smtpUrl?: string; from: string } = { from: 'Hearthly <no-reply@hearthly.local>' },
): Providers {
  if (mode === 'stub') {
    const stub = createStubProviders(logger);
    // Email goes through SMTP whenever it is configured (Mailpit locally), even in stub mode.
    return email.smtpUrl
      ? { ...stub, email: createSmtpEmail({ url: email.smtpUrl, from: email.from, logger }) }
      : stub;
  }
  throw new Error(
    'PROVIDER_MODE=live is not available yet: no SMS, email, DigiLocker, face match or UPI vendor adapter is configured.',
  );
}
