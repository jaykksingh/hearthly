// Static dummy data for regular help. "Now" is fixed so every screen reads
// the same: Thursday 29 Oct 2026, 6:40 AM IST.
import type { RegularHelp, WorkerOption } from './types';

export const NOW_ISO = '2026-10-29T06:40:00+05:30';
export const TODAY = '2026-10-29';
export const VISIT_PAISE = 36000;
export const START_DATE = '2026-09-01';

/** Days (YYYY-MM-DD) with a substitute, skipped by the customer. */
export const SUBSTITUTE_DAYS: Record<string, string> = {
  '2026-10-15': 'Rekha Devi',
  [TODAY]: 'Rekha Devi',
};
export const SKIPPED_DAYS = ['2026-10-23'];

export const REGULAR_HELP: RegularHelp[] = [
  {
    id: 'reg-1',
    status: 'active',
    category: { slug: 'cook', name: { en: 'Cook', hi: 'रसोइया' } },
    worker: { id: 'w-sunita', name: 'Sunita Devi', rating: 4.9, verified: true },
    window: { start: '07:00', end: '09:00' },
    days_label: { en: 'Daily', hi: 'रोज़' },
    paused_until: null,
    ends_on: null,
    today: {
      date: TODAY,
      state: 'substitute_expected',
      substitute: { name: 'Rekha Devi' },
    },
    mandate: {
      id: 'mandate-1',
      status: 'active',
      cap_paise: 1200000,
      next_debit_on: '2026-11-01',
      upi_handle: 'ja***@okaxis',
    },
    rate_per_visit_paise: VISIT_PAISE,
  },
];

export const WORKER_OPTIONS: WorkerOption[] = [
  { id: 'w-sunita', name: 'Sunita Devi', rating: 4.9, verified: true, is_current: true, note: null },
  {
    id: 'w-rekha',
    name: 'Rekha Devi',
    rating: 4.8,
    verified: true,
    is_current: false,
    note: { en: 'Has covered for Sunita before', hi: 'पहले भी सुनीता की जगह आ चुकी हैं' },
  },
  { id: 'w-meena', name: 'Meena Kumari', rating: 4.6, verified: true, is_current: false, note: null },
];

export const findRegular = (id: string) =>
  REGULAR_HELP.find(r => r.id === id) ?? REGULAR_HELP[0];
