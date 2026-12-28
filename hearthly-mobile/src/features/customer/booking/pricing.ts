// Local price, slot and preview calculations for the static UI. Same rules as
// the old mock API (placeholder prices, +15% Saturday surge) but synchronous
// and pure, so screens call them directly.
import {
  CATEGORIES,
  CONVENIENCE_FEE_PAISE,
  CANCEL_FEE_PAISE,
  DEFAULT_ADDRESS,
  GATE_NOTES,
  PACKS,
  SATURDAY_SURGE_LABEL,
  SITE_VISIT_PAISE,
  istDate,
} from '../data';
import type {
  BookingPreview,
  BookingPrice,
  BookingPriceLine,
  Draft,
  Quote,
  QuoteRequest,
  Slot,
  SlotDay,
  SlotsQuery,
  SlotsResponse,
  Surge,
  Text2,
} from '../types';
import { monthlyEstimate } from './logic';

const HOUR = 3600000;
const DAY = 86400000;
const t = (en: string, hi: string): Text2 => ({ en, hi });

const allServices = () =>
  CATEGORIES.flatMap(c => (c.services ?? []).filter(s => s.price));
const serviceById = (id: string) => allServices().find(s => s.id === id);

/** +15% for any slot on a Saturday (IST). */
export function saturdaySurge(startIso: string | null): Surge | null {
  if (!startIso) {
    return null;
  }
  const weekday = new Date(new Date(startIso).getTime() + 330 * 60000).getUTCDay();
  return weekday === 6 ? { pct: 15, label: SATURDAY_SURGE_LABEL } : null;
}

const withSurge = (base: number, surge: Surge | null) =>
  Math.round(base * (1 + (surge?.pct ?? 0) / 100));

/** The rate card quote for a selection (fixed, by the hour or a crew). */
export function quoteFor(input: QuoteRequest): Quote {
  const lines: Quote['line_items'] = [];
  const add = (id: string, qty: number) => {
    const s = serviceById(id);
    if (!s || !s.price || qty <= 0) {
      return;
    }
    const unit = s.price.customer_paise;
    lines.push({
      service_id: s.id,
      name: s.name,
      qty,
      unit: s.unit,
      unit_price_paise: unit,
      amount_paise: unit * qty,
    });
  };
  if (input.mode === 'fixed') {
    (input.items ?? []).forEach(i => add(i.service_id, i.qty));
  } else if (input.mode === 'by_time') {
    add(input.service_id ?? '', input.hours ?? 0);
  } else if (input.crew) {
    add('svc-mason-day', input.crew.skilled * input.crew.days);
    add('svc-helper-day', input.crew.helpers * input.crew.days);
  }
  const subtotal = lines.reduce((s, l) => s + l.amount_paise, 0);
  return {
    line_items: lines,
    subtotal_paise: subtotal,
    surge: null,
    convenience_fee_paise: CONVENIENCE_FEE_PAISE,
    total_paise: subtotal + CONVENIENCE_FEE_PAISE,
    material: 'at_cost_customer_approved',
    currency: 'INR',
    priced_at: new Date().toISOString(),
  };
}

function priceFrom(
  lines: BookingPriceLine[],
  surge: Surge | null,
  extra: Partial<BookingPrice> = {},
): BookingPrice {
  const subtotal = lines.reduce((s, l) => s + l.amount_paise, 0);
  return {
    line_items: lines,
    subtotal_paise: subtotal,
    surge,
    convenience_fee_paise: CONVENIENCE_FEE_PAISE,
    site_visit_fee_paise: 0,
    site_visit_credit_paise: 0,
    total_paise: subtotal + CONVENIENCE_FEE_PAISE,
    currency: 'INR',
    priced_at: new Date().toISOString(),
    ...extra,
  };
}

const lineFor = (
  id: string,
  qty: number,
  surge: Surge | null,
): BookingPriceLine | null => {
  const s = serviceById(id);
  if (!s || !s.price) {
    return null;
  }
  const unit = withSurge(s.price.base_customer_paise, surge);
  return {
    service_id: s.id,
    name: s.name,
    qty,
    unit: s.unit,
    unit_price_paise: unit,
    amount_paise: unit * qty,
  };
};

const compact = <T,>(a: (T | null)[]): T[] => a.filter((x): x is T => !!x);

/** The frozen-looking price of a draft at `startIso` (null for a quote). */
export function priceForDraft(
  d: Draft,
  startIso: string | null,
): BookingPrice {
  if (d.mode === 'quote') {
    return priceFrom([], null, {
      subtotal_paise: null,
      total_paise: null,
      site_visit_fee_paise: SITE_VISIT_PAISE,
    });
  }
  const surge = saturdaySurge(startIso);
  if (d.mode === 'pack') {
    const pack = PACKS.find(p => p.slug === d.packSlug) ?? PACKS[0];
    const price = withSurge(pack.price_paise, surge);
    return priceFrom(
      [
        {
          service_id: null,
          name: pack.name,
          qty: 1,
          unit: 'pack',
          unit_price_paise: price,
          amount_paise: price,
        },
        ...pack.items.map(i => ({
          service_id: i.service_id,
          name: i.name,
          qty: i.qty,
          unit: 'item' as const,
          unit_price_paise: 0,
          amount_paise: 0,
          included_in_pack: true,
        })),
      ],
      surge,
    );
  }
  if (d.mode === 'by_time') {
    return priceFrom(
      compact([lineFor(d.service?.id ?? '', d.hours, surge)]),
      surge,
    );
  }
  if (d.mode === 'crew_day' && d.crew) {
    return priceFrom(
      compact([
        d.crew.skilled > 0
          ? lineFor('svc-mason-day', d.crew.skilled * d.crew.days, surge)
          : null,
        d.crew.helpers > 0
          ? lineFor('svc-helper-day', d.crew.helpers * d.crew.days, surge)
          : null,
      ]),
      surge,
    );
  }
  return priceFrom(
    compact(
      d.items.filter(i => i.qty > 0).map(i => lineFor(i.service_id, i.qty, surge)),
    ),
    surge,
  );
}

/** Review screen data: price snapshot, gate note, cancel and payment lines. */
export function previewFor(d: Draft, nowMs = Date.now()): BookingPreview {
  const sched = d.schedule;
  const start =
    sched?.type === 'slot'
      ? sched.start
      : sched?.type === 'asap'
      ? new Date(nowMs + HOUR).toISOString()
      : null;
  const price = priceForDraft(d, start);
  const rate = price.line_items[0];
  return {
    schedule: {
      asap: sched?.type === 'asap',
      start,
      end: start
        ? new Date(
            new Date(start).getTime() +
              (d.mode === 'by_time' ? d.hours : 2) * HOUR,
          ).toISOString()
        : null,
    },
    price,
    gate: {
      approval: DEFAULT_ADDRESS.gate_approval,
      note: GATE_NOTES[DEFAULT_ADDRESS.gate_approval],
    },
    payment: { timing: 'after_job', charged_now_paise: 0 },
    cancellation: {
      free_until: 'assignment',
      fee_after_assignment_paise: CANCEL_FEE_PAISE,
    },
    recurring_estimate:
      d.frequency !== 'once' && rate
        ? {
            frequency: d.frequency,
            visits_per_month: 0,
            monthly_estimate_paise: monthlyEstimate(
              rate.unit_price_paise,
              d.hours,
              d.frequency,
              d.pickDays,
            ),
            autopay_required: d.frequency === 'daily',
          }
        : null,
    pack: d.mode === 'pack' ? { remaining: 8 } : null,
    warnings: price.surge
      ? [
          {
            code: 'SURGE_APPLIES',
            message: t(
              'A Saturday surge applies to this slot.',
              'इस स्लॉट पर शनिवार की सर्ज लागू है।',
            ),
          },
        ]
      : [],
  };
}

// ---- Slots ---------------------------------------------------------------------

const periodOf = (h: number): Slot['period'] =>
  h < 12 ? 'morning' : h < 16 ? 'afternoon' : 'evening';

const slotStart = (date: string, hour: number) =>
  new Date(`${date}T${String(hour).padStart(2, '0')}:00:00+05:30`).toISOString();

/** Open days and slots for a booking mode, relative to `nowMs`. */
export function slotsFor(q: SlotsQuery, nowMs = Date.now()): SlotsResponse {
  const first = q.from ?? istDate(nowMs);
  const count = Math.min(14, Math.max(1, q.days ?? 7));
  const today = new Date(`${istDate(nowMs)}T12:00:00+05:30`).getTime();
  const days: SlotDay[] = Array.from({ length: count }, (_, k) => {
    const dayMs = new Date(`${first}T12:00:00+05:30`).getTime() + k * DAY;
    const date = istDate(dayMs);
    const i = Math.round((dayMs - today) / DAY);
    const fullDay = i === 2;
    if (q.mode === 'quote') {
      return { date, available: !fullDay, slots: [] };
    }
    if (q.mode === 'crew_day') {
      return {
        date,
        available: !fullDay,
        slots: [
          {
            start: slotStart(date, 9),
            label: '09:00',
            period: 'morning',
            available: !fullDay,
            ...(fullDay ? { reason: 'full' as const } : {}),
            busy: true,
          },
        ],
      };
    }
    const remaining =
      q.mode === 'pack' ? (i < 0 || i === 2 ? 0 : Math.max(1, 12 - i)) : undefined;
    const slots: Slot[] = [];
    for (let h = 8; h <= 18; h++) {
      let reason: Slot['reason'];
      if (i < 0) {
        reason = 'past';
      } else if (i === 0 && (h === 8 || h === 9)) {
        reason = 'too_soon';
      } else if (fullDay || h === 13 || h === 18 || remaining === 0) {
        reason = 'full';
      }
      slots.push({
        start: slotStart(date, h),
        label: `${String(h).padStart(2, '0')}:00`,
        period: periodOf(h),
        available: !reason,
        ...(reason ? { reason } : {}),
        busy: h >= 9 && h <= 11,
      });
    }
    return {
      date,
      available: slots.some(s => s.available),
      ...(remaining !== undefined ? { remaining } : {}),
      slots,
    };
  });
  const asapMode = q.mode === 'fixed' || q.mode === 'by_time';
  return {
    timezone: 'Asia/Kolkata',
    server_now: new Date(nowMs).toISOString(),
    asap: { available: asapMode, eta_minutes: 60 },
    busy_hint: t(
      'Workers here are busiest 9 to 11 AM. Pick another time for a faster match.',
      'यहाँ वर्कर सुबह 9 से 11 बजे सबसे व्यस्त रहते हैं। जल्दी मिलने के लिए दूसरा समय चुनें।',
    ),
    days,
  };
}
