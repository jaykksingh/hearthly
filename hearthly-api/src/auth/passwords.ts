import { createHmac } from 'node:crypto';

/**
 * Admin passwords are peppered before they reach Supabase Auth.
 *
 * Supabase Auth stores (a bcrypt hash of) `pepperPassword(password)`, never the password
 * itself. Only this API knows the pepper, so the only way to sign in with a password is
 * through this API, with its per-account lockout and per-IP limits. Trying passwords against
 * Supabase directly (the anon key is public: it has shipped in app builds) can never succeed.
 *
 * The result has an upper-case letter, a lower-case letter, a digit and a symbol, so it meets
 * any Supabase password policy, and is 47 characters (bcrypt reads at most 72 bytes).
 */
export function pepperPassword(pepper: string, password: string): string {
  const mac = createHmac('sha256', pepper)
    .update(`hearthly-password-v1:${password.normalize('NFC')}`)
    .digest('base64url');
  return `Hp1!${mac}`;
}

export interface PasswordPolicy {
  passwordPepper: string;
  /** Also accept (once, then re-store peppered) a password stored before peppering. */
  legacyPasswordFallback: boolean;
}

export interface PasswordCandidate {
  value: string;
  peppered: boolean;
}

/** What may be stored for this password: the peppered value, then (while allowed) the plain one. */
export function passwordCandidates(policy: PasswordPolicy, password: string): PasswordCandidate[] {
  const peppered = { value: pepperPassword(policy.passwordPepper, password), peppered: true };
  return policy.legacyPasswordFallback
    ? [peppered, { value: password, peppered: false }]
    : [peppered];
}
