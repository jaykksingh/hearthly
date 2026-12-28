import type { DocStatus, PartnerDocument } from '@/types';

/** "Expiring" means within 30 days (API_CONTRACT_M2_M3.md, an Assumption). */
export const EXPIRING_DAYS = 30;
const DAY = 86400000;

const RANK: Record<DocStatus, number> = {
  valid: 0,
  pending: 0,
  missing: 0,
  expiring: 1,
  expired: 2,
};

/**
 * The status to show. The API's status wins unless the date says worse
 * (a cached profile can be days old while the document ran out).
 */
export function effectiveStatus(
  doc: PartnerDocument,
  now: number = Date.now(),
): DocStatus {
  if (!doc.expires_at || doc.status === 'pending' || doc.status === 'missing') {
    return doc.status;
  }
  const left = new Date(doc.expires_at).getTime() - now;
  const byDate: DocStatus =
    left < 0 ? 'expired' : left <= EXPIRING_DAYS * DAY ? 'expiring' : 'valid';
  return RANK[byDate] > RANK[doc.status] ? byDate : doc.status;
}

export type DocAlert = {
  doc: PartnerDocument;
  severity: 'expired' | 'expiring';
};

/** Documents that need a renew banner: expired first, then expiring. */
export function documentAlerts(
  docs: PartnerDocument[],
  now: number = Date.now(),
): DocAlert[] {
  const out: DocAlert[] = [];
  for (const doc of docs) {
    const s = effectiveStatus(doc, now);
    if (s === 'expired' || s === 'expiring') {
      out.push({ doc, severity: s });
    }
  }
  return out.sort(
    (a, b) =>
      Number(b.severity === 'expired') - Number(a.severity === 'expired'),
  );
}

/** Pill tone for a document status. */
export const docTone = (s: DocStatus) =>
  s === 'valid'
    ? 'success'
    : s === 'expired'
    ? 'danger'
    : s === 'expiring' || s === 'pending'
    ? 'warning'
    : 'neutral';
