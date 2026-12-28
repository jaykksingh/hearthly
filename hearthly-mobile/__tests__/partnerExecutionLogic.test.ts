import {
  amountDue,
  billOutcome,
  billTotal,
  checklistProgress,
  codeMatches,
  elapsedMinutes,
  isRunningLate,
  navigationUrl,
  parseRupees,
  tagsForStars,
  validateBill,
} from '@/features/partner/execution/logic';
import type { MaterialBill } from '@/features/partner/execution/types';

describe('execution logic', () => {
  it('computes elapsed minutes without going negative', () => {
    const start = Date.parse('2026-01-01T10:00:00.000Z');
    expect(elapsedMinutes(start, start + 22 * 60000 + 5000)).toBe(22);
    expect(elapsedMinutes(start, start - 5000)).toBe(0);
    expect(elapsedMinutes(null, start)).toBe(0);
  });

  it('detects running late past the grace period', () => {
    const slot = Date.parse('2026-01-01T10:00:00.000Z');
    const t = slot - 20 * 60000;
    expect(isRunningLate(slot, 25, t)).toBe(false); // 5 min late, within grace
    expect(isRunningLate(slot, 40, t)).toBe(true);
    expect(isRunningLate(slot, null, t)).toBe(false);
  });

  it('parses rupee amounts into paise', () => {
    expect(parseRupees('60')).toBe(6000);
    expect(parseRupees('1,250.50')).toBe(125050);
    expect(parseRupees('0')).toBeNull();
    expect(parseRupees('abc')).toBeNull();
    expect(parseRupees('')).toBeNull();
  });

  it('validates a bill: photo, lines, amounts', () => {
    const ok = [
      { name: 'Clamp', amount: '60' },
      { name: 'Wire', amount: '80' },
      { name: '', amount: '' },
    ];
    expect(validateBill(ok, null)).toEqual({ ok: false, reason: 'photo' });
    expect(validateBill([{ name: '', amount: '' }], 'file://a')).toEqual({
      ok: false,
      reason: 'lines',
    });
    expect(validateBill([{ name: 'Clamp', amount: '' }], 'file://a')).toEqual({
      ok: false,
      reason: 'line',
    });
    expect(validateBill(ok, 'file://a')).toMatchObject({
      ok: true,
      total_paise: 14000,
    });
    expect(billTotal([{ name: 'a', amount_paise: 5 }])).toBe(5);
  });

  it('charges work plus approved material only', () => {
    const bill = (status: 'approved' | 'pending', p: number): MaterialBill => ({
      id: status,
      lines: [],
      total_paise: p,
      receipt_photo: null,
      status,
      customer_note: null,
      submitted_at: 0,
    });
    expect(
      amountDue({
        work_paise: 24900,
        bills: [bill('approved', 14000), bill('pending', 9000)],
      }),
    ).toBe(38900);
  });

  it('decides the bill outcome and the start code', () => {
    expect(billOutcome(14000, 200000)).toBe('approved');
    expect(billOutcome(250000, 200000)).toBe('question');
    expect(codeMatches('4821', '4821')).toBe(true);
    expect(codeMatches('1111', '4821')).toBe(false);
  });

  it('tracks checklist progress', () => {
    const p = checklistProgress([
      { id: 'a', label: { en: '', hi: '' }, done: true },
      { id: 'b', label: { en: '', hi: '' }, done: false },
    ]);
    expect(p).toEqual({ done: 1, total: 2, complete: false });
  });

  it('builds navigation links and rating tags', () => {
    expect(navigationUrl(1, 2, 'android')).toBe('google.navigation:q=1,2');
    expect(navigationUrl(1, 2, 'ios')).toContain('maps.apple.com');
    expect(tagsForStars(5)).toContain('polite');
    expect(tagsForStars(1)).toContain('rude');
    expect(tagsForStars(0)).toEqual([]);
  });
});
