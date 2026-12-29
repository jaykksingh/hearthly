import { timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import type { Request } from 'express';
import type { AuditEntry, Store } from '../data/types.js';

/**
 * Audit action names written by the admin modules. All of them are written by the API
 * itself; clients cannot report events.
 */
export const AuditAction = {
  signInSuccess: 'admin.sign_in.success',
  signInFailed: 'admin.sign_in.failed',
  signInLocked: 'admin.sign_in.locked',
  mfaEnrolled: 'admin.mfa_enrolled',
  mfaVerified: 'admin.mfa_verified',
  mfaFailed: 'admin.mfa_failed',
  mfaLocked: 'admin.mfa_locked',
  signOut: 'admin.sign_out',
  staffMfaReset: 'admin.staff.mfa_reset',
  staffMfaFactorsRemoved: 'admin.staff.mfa_factors_removed',
  staffInvited: 'admin.staff.invited',
  staffInviteRevoked: 'admin.staff.invite_revoked',
  staffInviteAccepted: 'admin.staff.invite_accepted',
  staffRoleChanged: 'admin.staff.role_changed',
  staffTwoStepDeadlineChanged: 'admin.staff.two_step_deadline_changed',
  verificationApproved: 'admin.verification.approved',
  verificationRejected: 'admin.verification.rejected',
  verificationDocumentRequested: 'admin.verification.document_requested',
  verificationPoliceChased: 'admin.verification.police_chased',
  verificationChecksUpdated: 'admin.verification.checks_updated',
} as const;

/** A well-formed IPv4 or IPv6 address (what the audit_logs.ip `inet` column accepts), or null. */
export function validIp(value: string | null | undefined): string | null {
  const v = value?.trim();
  if (!v) return null;
  // Express may report IPv4 clients as IPv4-mapped IPv6.
  const plain = v.startsWith('::ffff:') && isIP(v.slice(7)) === 4 ? v.slice(7) : v;
  return isIP(plain) ? plain : null;
}

/**
 * The bucket an address counts in: the IPv4 address itself, or the /64 network for IPv6
 * (one home or phone connection gets a whole /64, so single IPv6 addresses are free to
 * rotate and would each get their own allowance).
 */
export function ipBucket(ip: string): string {
  if (isIP(ip) !== 6 || ip.includes('.')) return ip;
  const [head, tail = ''] = ip.toLowerCase().split('::');
  const left = head ? head.split(':') : [];
  const right = ip.includes('::') && tail ? tail.split(':') : [];
  const groups = ip.includes('::')
    ? [...left, ...Array<string>(8 - left.length - right.length).fill('0'), ...right]
    : left;
  return `${groups
    .slice(0, 4)
    .map((g) => g.replace(/^0+(?=.)/, ''))
    .join(':')}::/64`;
}

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export interface ClientIdentity {
  /** The browser's IP, or null when it is not known. Never the admin console's server. */
  ip: string | null;
  user_agent: string | null;
  /** True when the admin console's server forwarded the client (shared secret matched). */
  forwarded: boolean;
}

/**
 * The real client behind a request.
 * - From the admin console (its server calls the API): the browser's IP and user agent come
 *   in X-Client-Ip / X-Client-User-Agent and are believed only with the shared secret
 *   (CLIENT_FORWARDING_SECRET). If the forwarded IP is missing or malformed, the IP is
 *   unknown (null); it never falls back to the console server's own IP, which would put
 *   every staff member in one rate-limit bucket.
 * - Anything else (direct callers): the connection's address (Express trust proxy).
 */
export function clientOf(req: Request, forwardingSecret: string | undefined): ClientIdentity {
  const secret = req.get('x-client-forwarding-secret');
  if (forwardingSecret && secret && safeEqual(secret, forwardingSecret)) {
    return {
      ip: validIp(req.get('x-client-ip')),
      user_agent: req.get('x-client-user-agent')?.slice(0, 200) ?? null,
      forwarded: true,
    };
  }
  return {
    ip: validIp(req.ip),
    user_agent: req.get('user-agent')?.slice(0, 200) ?? null,
    forwarded: false,
  };
}

/**
 * Writes one audit_logs row for a known user. Awaited on purpose: callers run it before
 * granting anything, so a failed write stops the request (there is no unaudited access).
 */
export async function writeAudit(
  deps: { store: Store; forwardingSecret?: string },
  req: Request,
  entry: Omit<AuditEntry, 'ip'> & { actor_id: string },
): Promise<void> {
  await deps.store.insertAudit(auditEntry(deps, req, entry));
}

/** The entry with the client's details, for store calls that write it in their transaction. */
export function auditEntry(
  deps: { forwardingSecret?: string },
  req: Request,
  entry: Omit<AuditEntry, 'ip'> & { actor_id: string },
): AuditEntry & { actor_id: string } {
  const { ip, user_agent } = clientOf(req, deps.forwardingSecret);
  return {
    ...entry,
    ip,
    metadata: { ...entry.metadata, user_agent, request_id: req.id },
  };
}
