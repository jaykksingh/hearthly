import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { defineConfig } from 'vitest/config';

/**
 * `npm test`                  unit suite on in-memory fakes (no network, no Docker).
 * `INTEGRATION=1 npm test`    integration suite against the local Supabase stack
 *                             (`npx supabase start`; SUPABASE_* read from .env or the shell).
 */
const integration = process.env.INTEGRATION === '1';

/**
 * Integration env: `.env`, then `.env.integration` (local-stack values when `.env` points at a
 * shared project), then the shell. The suite creates and deletes accounts and fills rate-limit
 * and audit tables, so it refuses anything but a local Supabase.
 */
const integrationEnv = integration
  ? { ...dotenv('.env'), ...dotenv('.env.integration'), ...pickDefined(process.env) }
  : {};
if (
  integration &&
  !/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/.test(integrationEnv.SUPABASE_URL ?? '')
) {
  throw new Error(
    `INTEGRATION=1 runs only against a local Supabase, not ${integrationEnv.SUPABASE_URL ?? '(unset)'}. ` +
      'Put the local values in .env.integration (see README).',
  );
}

export default defineConfig({
  test: {
    environment: 'node',
    include: integration ? ['tests/integration/**/*.test.ts'] : ['tests/**/*.test.ts'],
    exclude: integration ? [] : ['tests/integration/**', 'node_modules/**'],
    // Integration tests share one database; run files one at a time.
    fileParallelism: !integration,
    testTimeout: integration ? 30_000 : 5_000,
    env: integration
      ? { ...integrationEnv, NODE_ENV: 'test' }
      : {
          NODE_ENV: 'test',
          SUPABASE_URL: 'http://localhost:54321',
          SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key',
          PASSWORD_PEPPER: 'test-password-pepper-0123456789abcdef',
        },
  },
});

function pickDefined(env: NodeJS.ProcessEnv): Record<string, string> {
  return Object.fromEntries(
    Object.entries(env).filter((e): e is [string, string] => e[1] !== undefined),
  );
}

function dotenv(path: string): Record<string, string> {
  if (!existsSync(path)) return {};
  return Object.fromEntries(
    Object.entries(parseEnv(readFileSync(path, 'utf8'))).filter(
      (e): e is [string, string] => e[1] !== undefined,
    ),
  );
}
