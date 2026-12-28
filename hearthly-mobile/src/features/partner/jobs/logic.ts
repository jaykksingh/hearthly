// Pure rules for partner jobs: offer state, call-off lateness, availability
// validation and address display. No React, no network.
import type { AvailabilityInput, JobDetail, Offer } from '../types';

/** Whole seconds until `expiresAtIso`, never negative. */
export function secondsUntil(expiresAtIso: string, nowMs: number): number {
  const left = Date.parse(expiresAtIso) - nowMs;
  return Number.isNaN(left) ? 0 : Math.max(0, Math.ceil(left / 1000));
}

/** `substitute_late_calloff_minutes` default. */
export const LATE_CALLOFF_MINUTES = 60;
export const RADIUS_OPTIONS = [3, 5, 8] as const;

/** Offer status as shown when the offer is not live. */
export type OfferView = 'live' | 'taken' | 'expired' | 'withdrawn' | 'accepted';

export function offerView(
  offer: Pick<Offer, 'status' | 'expires_at'>,
  nowMs: number,
): OfferView {
  switch (offer.status) {
    case 'offered':
      return secondsUntil(offer.expires_at, nowMs) > 0 ? 'live' : 'expired';
    case 'accepted':
      return 'accepted';
    case 'taken':
      return 'taken';
    case 'withdrawn':
      return 'withdrawn';
    default:
      return 'expired'; // expired, declined
  }
}

/**
 * Late call-off (contract 7.5): scheduled start is less than
 * `substitute_late_calloff_minutes` away. The API decides (`late` in the
 * response); this drives the warning shown before sending.
 */
export function isLateCallOff(
  slotStartIso: string,
  nowMs: number,
  thresholdMinutes: number = LATE_CALLOFF_MINUTES,
): boolean {
  const start = Date.parse(slotStartIso);
  if (Number.isNaN(start)) {
    return false;
  }
  return start - nowMs < thresholdMinutes * 60 * 1000;
}

export type AvailabilityErrors = Record<string, string>;

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const toMinutes = (hhmm: string): number | null => {
  const m = HHMM.exec(hhmm);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

export const fromMinutes = (min: number): string =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(
    2,
    '0',
  )}`;

/**
 * PUT /partner/availability rules (contract 10.2): 1 to 7 unique weekdays
 * (1..7), start before end, 15 minute steps, radius 3, 5 or 8, job types a
 * non-empty subset of the allowed ones. Returns field -> error code.
 */
export function validateAvailability(
  input: AvailabilityInput,
  allowedJobTypes: string[],
): { ok: boolean; fields: AvailabilityErrors } {
  const fields: AvailabilityErrors = {};
  if (input.days.length < 1 || input.days.length > 7) {
    fields.days = 'count';
  }
  const seen = new Set<number>();
  input.days.forEach((d, i) => {
    const key = `days.${i}`;
    if (!Number.isInteger(d.weekday) || d.weekday < 1 || d.weekday > 7) {
      fields[key] = 'weekday';
      return;
    }
    if (seen.has(d.weekday)) {
      fields[key] = 'duplicate';
    }
    seen.add(d.weekday);
    const s = toMinutes(d.start);
    const e = toMinutes(d.end);
    if (s === null || e === null) {
      fields[key] = fields[key] ?? 'format';
    } else if (s % 15 !== 0 || e % 15 !== 0) {
      fields[key] = fields[key] ?? 'step';
    } else if (s >= e) {
      fields[key] = fields[key] ?? 'order';
    }
  });
  if (!(RADIUS_OPTIONS as readonly number[]).includes(input.radius_km)) {
    fields.radius_km = 'radius';
  }
  if (input.job_types.length < 1) {
    fields.job_types = 'empty';
  } else if (input.job_types.some(t => !allowedJobTypes.includes(t))) {
    fields.job_types = 'not_allowed';
  }
  return { ok: Object.keys(fields).length === 0, fields };
}

/** Address and gate code are shown only while the API returns them. */
export function jobVisibility(job: Pick<JobDetail, 'address' | 'gate'>) {
  return {
    showAddress: !!job.address,
    showGateCode: !!job.gate.code,
  };
}

/** Address lines in reading order, skipping empty parts. */
export function addressLines(a: NonNullable<JobDetail['address']>): string[] {
  const unit = [a.tower, a.flat_no ?? a.house_no].filter(Boolean).join(' / ');
  return [
    a.society_name,
    unit || null,
    a.street,
    a.landmark,
    [a.area, a.city, a.pincode].filter(Boolean).join(', '),
  ].filter((l): l is string => !!l);
}
