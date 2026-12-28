// Pure rules for the M4 customer booking flows. No React, no network, so the
// price display, cancel fee preview, matching handling, crew total and pack
// slot rules are unit-tested directly.
import type {
  Booking,
  BookingPrice,
  BookingStatus,
  CancelPolicy,
  Draft,
  Frequency,
  Pack,
  PackSlot,
  Slot,
  SlotPeriod,
  Text2,
} from '../types';
import type { PillTone } from '@/shared/components';
import type { Address, Category, Service } from '@/types';
import { sampleDraft } from '../data';

// ---- Draft ------------------------------------------------------------------

export const emptyDraft = (): Draft => ({
  mode: 'fixed',
  items: [],
  hours: 1,
  frequency: 'once',
  pickDays: [],
  preferences: {},
  material: null,
  notes: '',
  media: [],
  schedule: null,
});

// ---- Price display (C10) ----------------------------------------------------

export type PriceLineView = {
  key: string;
  name: Text2;
  qty: number;
  unit: string;
  unitPaise: number;
  amountPaise: number;
  included: boolean;
};

export type PriceView = {
  lines: PriceLineView[];
  surge: { pct: number; label: Text2 } | null;
  feePaise: number;
  visitFeePaise: number;
  visitCreditPaise: number;
  /** Shown as given: the snapshot is the truth, never recomputed here. */
  subtotalPaise: number | null;
  totalPaise: number | null;
};

export function priceView(price: BookingPrice): PriceView {
  return {
    lines: price.line_items.map((l, i) => ({
      key: `${l.service_id ?? 'line'}-${i}`,
      name: l.name,
      qty: l.qty,
      unit: l.unit,
      unitPaise: l.unit_price_paise,
      amountPaise: l.amount_paise,
      included: !!l.included_in_pack,
    })),
    surge: price.surge,
    feePaise: price.convenience_fee_paise,
    visitFeePaise: price.site_visit_fee_paise,
    visitCreditPaise: price.site_visit_credit_paise,
    subtotalPaise: price.subtotal_paise,
    totalPaise: price.total_paise,
  };
}

/** Confirm is blocked for recurring plans (create needs M8, AutoPay M6). */
export const canConfirm = (d: Pick<Draft, 'frequency'>) =>
  d.frequency === 'once';

// ---- Finding a worker (C11) -------------------------------------------------

/** The fake "finding worker" screen: ticks, then lands on the booking. */
export const SEARCH_TICK_MS = 1500;
export const SEARCH_TICKS = 4;

// ---- Cancel (C27) -----------------------------------------------------------

export type CancelView = { kind: 'free' } | { kind: 'fee'; feePaise: number };

/**
 * Free cancel is shown whenever the policy says `free` (or the fee is 0).
 */
export function cancelView(policy: CancelPolicy): CancelView {
  if (policy.free || policy.fee_paise <= 0) {
    return { kind: 'free' };
  }
  return { kind: 'fee', feePaise: policy.fee_paise };
}

export const NOTE_MAX = 300;

// ---- Crew (C14) -------------------------------------------------------------

export const CREW_MAX_PER_ROLE = 20;

export type CrewRates = { skilledPaise: number; helperPaise: number };

/** Per-day cost of a crew, before the convenience fee. */
export function crewPerDay(
  c: { skilled: number; helpers: number },
  r: CrewRates,
) {
  return c.skilled * r.skilledPaise + c.helpers * r.helperPaise;
}

export function crewTotal(
  c: { skilled: number; helpers: number; days: number },
  r: CrewRates,
  feePaise: number,
) {
  return crewPerDay(c, r) * c.days + feePaise;
}

/** At least one mason; at most 20 of each; days within the cap. */
export function crewValid(
  c: { skilled: number; helpers: number; days: number },
  maxDays = 5,
) {
  return (
    c.skilled >= 1 &&
    c.skilled <= CREW_MAX_PER_ROLE &&
    c.helpers >= 0 &&
    c.helpers <= CREW_MAX_PER_ROLE &&
    c.days >= 1 &&
    c.days <= maxDays
  );
}

// ---- Packs (C16) ------------------------------------------------------------

export type PackSlotView = {
  date: string;
  disabled: boolean;
  state: 'full' | 'left';
  remaining: number;
};

/** Sold-out dates (remaining 0 or flagged) are disabled. */
export function packSlotView(s: PackSlot): PackSlotView {
  const soldOut = s.sold_out === true || s.remaining <= 0;
  return {
    date: s.date,
    disabled: soldOut,
    state: soldOut ? 'full' : 'left',
    remaining: Math.max(0, s.remaining),
  };
}

/** The price shown before booking includes any active surge. */
export function packPrice(p: Pack): {
  paise: number;
  surged: boolean;
  basePaise: number;
} {
  const paise = p.price_with_surge_paise ?? p.price_paise;
  return {
    paise,
    surged: !!p.surge && paise !== p.price_paise,
    basePaise: p.price_paise,
  };
}

export const firstOpenPackDate = (p: Pack) =>
  p.slots.find(s => !packSlotView(s).disabled)?.date ?? null;

// ---- Slots (C09) ------------------------------------------------------------

export const PERIODS: SlotPeriod[] = ['morning', 'afternoon', 'evening'];

export function groupByPeriod(slots: Slot[]) {
  return PERIODS.map(period => ({
    period,
    slots: slots.filter(s => s.period === period),
  })).filter(g => g.slots.length > 0);
}

// ---- Cook by time (C13) -----------------------------------------------------

export const COOK_HOURS_MIN = 1;
export const COOK_HOURS_MAX = 4;

export function visitsPerMonth(freq: Frequency, pickDays: number[]) {
  switch (freq) {
    case 'daily':
      return 30;
    case 'weekdays':
      return 22;
    case 'pick_days':
      return pickDays.length * 4;
    default:
      return 0;
  }
}

/** rate x hours x visits, as the API's recurring_estimate. */
export const monthlyEstimate = (
  ratePaise: number,
  hours: number,
  freq: Frequency,
  pickDays: number[],
) => ratePaise * hours * visitsPerMonth(freq, pickDays);

// ---- Status -----------------------------------------------------------------

export function statusTone(s: BookingStatus): PillTone {
  switch (s) {
    case 'assigned':
    case 'completed':
    case 'paid':
      return 'success';
    case 'canceled':
    case 'refunded':
    case 'disputed':
      return 'danger';
    case 'quote_received':
    case 'unfilled':
      return 'warning';
    default:
      return 'neutral';
  }
}

export const isTerminal = (s: BookingStatus) =>
  s === 'canceled' || s === 'completed' || s === 'refunded';

/** Statuses where the detail screen keeps refreshing itself. */
export const isMoving = (s: BookingStatus) =>
  [
    'requested',
    'quote_pending',
    'finding_worker',
    'unfilled',
    'substitute_pending',
  ].includes(s);

/** Hours of a by-time booking, from its schedule. */
export function hoursOf(b: Pick<Booking, 'schedule'>): number | undefined {
  if (!b.schedule) {
    return undefined;
  }
  const h =
    (new Date(b.schedule.end).getTime() -
      new Date(b.schedule.start).getTime()) /
    3600000;
  return h > 0 ? h : undefined;
}

// ---- Draft built from the rate card, carried through route params -----------


/** The fixed-task draft for the rate card picks (`qtys` by service id). */
export function fixedDraft(
  category: Category,
  qtys: Record<string, number>,
): Draft {
  const items = (category.services ?? [])
    .filter(s => (qtys[s.id] ?? 0) > 0)
    .map(s => ({
      service_id: s.id,
      qty: qtys[s.id],
      name: s.name,
      max: s.max_qty,
    }));
  return {
    ...sampleDraft('fixed'),
    mode: 'fixed',
    categorySlug: category.slug,
    categoryName: category.name,
    items,
  };
}

/** The by-the-hour draft for a service and its hours. */
export function byTimeDraft(
  category: Category,
  service: Service,
  hours: number,
): Draft {
  return {
    ...sampleDraft('by_time'),
    mode: 'by_time',
    categorySlug: category.slug,
    categoryName: category.name,
    service: {
      id: service.id,
      name: service.name,
      min: service.min_qty,
      max: service.max_qty,
    },
    hours,
    items: [],
  };
}

/** The draft in params, or the sample one when a screen is opened directly. */
export const draftFromParams = (
  p: { draft?: Draft } | undefined,
  mode: Draft['mode'] = 'fixed',
): Draft => p?.draft ?? sampleDraft(mode);

/** The chosen address in params, or the default one. */
export const addressFromParams = (
  p: { address?: Address } | undefined,
  fallback: Address,
): Address => p?.address ?? fallback;
