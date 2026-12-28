/**
 * Stores an admin's password the way hearthly-api expects it (peppered), for example for a
 * new staff account or after a forgotten password. Reads the password from stdin so it does
 * not end up in the shell history.
 *
 *   printf '%s' 'New#Password1' | npm run password:set -- priya@hearthly.in
 *
 * Needs SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and PASSWORD_PEPPER (the API's .env, or the
 * staging/production values).
 */
import { pepperPassword } from '../src/auth/passwords.js';
import { env } from '../src/config/env.js';
import { createServiceClient } from '../src/lib/supabase.js';

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error('Usage: npm run password:set -- <email>  (password on stdin)');
  let password = '';
  for await (const chunk of process.stdin) password += chunk;
  password = password.replace(/\r?\n$/, '');
  if (password.length < 10) throw new Error('Use a password of at least 10 characters.');

  const db = createServiceClient();
  const { data: userId, error } = await db.rpc('user_id_by_email', { p_email: email });
  if (error) throw new Error(`lookup failed: ${error.message}`);
  if (!userId) throw new Error(`No account with the email ${email}.`);
  const { error: updateError } = await db.auth.admin.updateUserById(userId as string, {
    password: pepperPassword(env.PASSWORD_PEPPER, password),
  });
  if (updateError) throw new Error(`update failed: ${updateError.message}`);
  console.log(`Password set for ${email}. It works only through hearthly-api.`);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
