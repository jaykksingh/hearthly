import {
  addressLines,
  isLateCallOff,
  jobVisibility,
  offerView,
  secondsUntil,
  validateAvailability,
} from '@/features/partner/jobs/logic';
import type { Offer } from '@/features/partner/types';

const NOW = Date.parse('2026-11-09T10:00:00.000Z');
const at = (sec: number) => new Date(NOW + sec * 1000).toISOString();

const offer = (id: string, expiresInSec: number, over: Partial<Offer> = {}) =>
  ({
    id,
    status: 'offered',
    kind: 'auto',
    round: 1,
    expires_at: at(expiresInSec),
    ...over,
  } as Offer);

describe('countdown', () => {
  it('rounds up and stops at zero', () => {
    expect(secondsUntil(at(0.4), NOW)).toBe(1);
    expect(secondsUntil(at(30), NOW + 10000)).toBe(20);
    expect(secondsUntil(at(-5), NOW)).toBe(0);
    expect(secondsUntil('bad', NOW)).toBe(0);
  });

  it('shows expired once the countdown hits zero, even if status is still offered', () => {
    const o = offer('o1', 30);
    expect(offerView(o, NOW)).toBe('live');
    expect(offerView(o, NOW + 30000)).toBe('expired');
  });

  it('shows the status of a closed offer', () => {
    expect(offerView(offer('a', 30, { status: 'taken' }), NOW)).toBe('taken');
    expect(offerView(offer('a', 30, { status: 'withdrawn' }), NOW)).toBe(
      'withdrawn',
    );
    expect(offerView(offer('a', 30, { status: 'declined' }), NOW)).toBe(
      'expired',
    );
  });
});

describe('address lines', () => {
  it('skips empty parts', () => {
    expect(
      addressLines({
        society_name: 'Gaur City 2',
        tower: 'Tower 7',
        flat_no: '1204',
        house_no: null,
        street: null,
        area: 'Greater Noida West',
        city: 'Greater Noida',
        pincode: '201318',
        landmark: null,
        lat: null,
        lng: null,
        gate_approval: 'gate_app',
      }),
    ).toEqual([
      'Gaur City 2',
      'Tower 7 / 1204',
      'Greater Noida West, Greater Noida, 201318',
    ]);
  });
});

describe('late call-off warning rule', () => {
  const start = (min: number) => new Date(NOW + min * 60000).toISOString();
  it('is late inside 60 minutes of the slot', () => {
    expect(isLateCallOff(start(59), NOW)).toBe(true);
    expect(isLateCallOff(start(10), NOW)).toBe(true);
  });
  it('is not late at 60 minutes or more', () => {
    expect(isLateCallOff(start(60), NOW)).toBe(false);
    expect(isLateCallOff(start(300), NOW)).toBe(false);
  });
  it('honours another threshold and bad input', () => {
    expect(isLateCallOff(start(90), NOW, 120)).toBe(true);
    expect(isLateCallOff('bad', NOW)).toBe(false);
  });
});

describe('availability validation', () => {
  const ok = {
    days: [
      { weekday: 1, start: '07:00', end: '19:00' },
      { weekday: 2, start: '09:15', end: '17:45' },
    ],
    radius_km: 5,
    job_types: ['electrician'],
  };
  const allowed = ['electrician', 'helper'];

  it('accepts a valid week', () => {
    expect(validateAvailability(ok, allowed)).toEqual({ ok: true, fields: {} });
  });
  it('needs 1 to 7 days with unique weekdays 1..7', () => {
    expect(validateAvailability({ ...ok, days: [] }, allowed).fields.days).toBe(
      'count',
    );
    const dup = { ...ok, days: [ok.days[0], ok.days[0]] };
    expect(validateAvailability(dup, allowed).fields['days.1']).toBe(
      'duplicate',
    );
    const bad = { ...ok, days: [{ weekday: 8, start: '07:00', end: '19:00' }] };
    expect(validateAvailability(bad, allowed).fields['days.0']).toBe('weekday');
  });
  it('needs start before end in 15 minute steps', () => {
    const d = (start: string, end: string) => ({
      ...ok,
      days: [{ weekday: 1, start, end }],
    });
    expect(
      validateAvailability(d('10:00', '10:00'), allowed).fields['days.0'],
    ).toBe('order');
    expect(
      validateAvailability(d('11:00', '10:00'), allowed).fields['days.0'],
    ).toBe('order');
    expect(
      validateAvailability(d('07:10', '10:00'), allowed).fields['days.0'],
    ).toBe('step');
    expect(
      validateAvailability(d('7:00', '10:00'), allowed).fields['days.0'],
    ).toBe('format');
  });
  it('allows radius 3, 5 or 8 only', () => {
    [3, 5, 8].forEach(r =>
      expect(validateAvailability({ ...ok, radius_km: r }, allowed).ok).toBe(
        true,
      ),
    );
    expect(
      validateAvailability({ ...ok, radius_km: 4 }, allowed).fields.radius_km,
    ).toBe('radius');
  });
  it('needs job types from the allowed list', () => {
    expect(
      validateAvailability({ ...ok, job_types: [] }, allowed).fields.job_types,
    ).toBe('empty');
    expect(
      validateAvailability({ ...ok, job_types: ['plumber'] }, allowed).fields
        .job_types,
    ).toBe('not_allowed');
  });
});

describe('job visibility', () => {
  const gate = {
    code: '7305',
    code_expires_at: null,
    approval: 'gate_app' as const,
  };
  it('shows address and gate code only while the API returns them', () => {
    expect(jobVisibility({ address: {} as never, gate })).toEqual({
      showAddress: true,
      showGateCode: true,
    });
    expect(
      jobVisibility({ address: null, gate: { ...gate, code: null } }),
    ).toEqual({ showAddress: false, showGateCode: false });
  });
});
