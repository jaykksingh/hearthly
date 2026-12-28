import {
  documentAlerts,
  docTone,
  effectiveStatus,
} from '../src/features/partner/documents';
import { tradeLocked } from '../src/features/partner/profile/EditDetailsScreen';
import type { PartnerDocument } from '../src/types';

const NOW = Date.parse('2026-11-09T00:00:00Z');
const days = (n: number) => new Date(NOW + n * 86400000).toISOString();
const doc = (
  status: PartnerDocument['status'],
  expires_at: string | null,
  type: PartnerDocument['type'] = 'police_verification',
): PartnerDocument => ({ type, status, expires_at });

describe('document expiry display (PAR-PRO-02)', () => {
  it('keeps the API status when the date agrees', () => {
    expect(effectiveStatus(doc('valid', days(200)), NOW)).toBe('valid');
    expect(effectiveStatus(doc('expiring', days(10)), NOW)).toBe('expiring');
    expect(effectiveStatus(doc('expired', days(-3)), NOW)).toBe('expired');
  });
  it('upgrades a stale valid status when the date has passed or is close', () => {
    expect(effectiveStatus(doc('valid', days(-1)), NOW)).toBe('expired');
    expect(effectiveStatus(doc('valid', days(30)), NOW)).toBe('expiring');
    expect(effectiveStatus(doc('valid', days(31)), NOW)).toBe('valid');
  });
  it('never touches pending, missing or undated documents', () => {
    expect(effectiveStatus(doc('pending', days(-5)), NOW)).toBe('pending');
    expect(effectiveStatus(doc('missing', null), NOW)).toBe('missing');
    expect(effectiveStatus(doc('valid', null, 'aadhaar'), NOW)).toBe('valid');
  });
  it('raises alerts for expired and expiring only, expired first', () => {
    const alerts = documentAlerts(
      [
        doc('expiring', days(5), 'skill_certificate'),
        doc('valid', null, 'aadhaar'),
        doc('expired', days(-2)),
      ],
      NOW,
    );
    expect(alerts.map(a => [a.doc.type, a.severity])).toEqual([
      ['police_verification', 'expired'],
      ['skill_certificate', 'expiring'],
    ]);
  });
  it('maps statuses to pill tones', () => {
    expect(docTone('valid')).toBe('success');
    expect(docTone('expiring')).toBe('warning');
    expect(docTone('expired')).toBe('danger');
    expect(docTone('missing')).toBe('neutral');
  });
});

describe('profile rules', () => {
  it('locks the trade after approval only', () => {
    expect(tradeLocked('approved')).toBe(true);
    expect(tradeLocked('draft')).toBe(false);
    expect(tradeLocked('under_review')).toBe(false);
  });
});
