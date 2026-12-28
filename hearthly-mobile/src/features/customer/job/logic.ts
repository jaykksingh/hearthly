import type { BookingStatus } from '@/types';
import type { CallOff, ChecklistItem, JobStage, JobTracking } from './types';

const pad2 = (n: number) => String(n).padStart(2, '0');

/** Running job clock: "00:22" under an hour (mm:ss), "1:05:09" after. */
export function formatElapsed(startIso: string | null, nowMs: number): string {
  if (!startIso) {
    return '00:00';
  }
  const secs = Math.max(0, Math.floor((nowMs - new Date(startIso).getTime()) / 1000));
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  return h > 0 ? `${h}:${pad2(m)}:${pad2(s)}` : `${pad2(m)}:${pad2(s)}`;
}

/** How far along the route the worker is, 0 (far) to 1 (arrived). */
export function routeProgress(minutes: number, totalMinutes = 12): number {
  if (totalMinutes <= 0) {
    return 1;
  }
  return Math.min(1, Math.max(0, 1 - minutes / totalMinutes));
}

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(p => p[0]?.toUpperCase())
    .join('');

export const whatsappUrl = (message: string) =>
  `whatsapp://send?text=${encodeURIComponent(message)}`;

/** Booking statuses that have a live job to follow (booking detail link). */
export const TRACKABLE: BookingStatus[] = [
  'assigned',
  'on_the_way',
  'arrived',
  'in_progress',
  'awaiting_payment',
  'paid',
  'completed',
];
export const isTrackable = (s: BookingStatus) => TRACKABLE.includes(s);

/** i18n key suffix for the screen title of a stage. */
export function stageTitleKey(stage: JobStage): string {
  switch (stage) {
    case 'on_the_way':
      return 'onWay';
    case 'arrived':
      return 'arrived';
    case 'in_progress':
      return 'inProgress';
    case 'awaiting_payment':
      return 'done';
    case 'paid':
      return 'paid';
    default:
      return 'skipped';
  }
}

/** assigned, arriving, arrived: the three states of the on-the-way screen. */
export function arrivalState(job: Pick<JobTracking, 'stage' | 'eta'>) {
  if (job.stage === 'arrived') {
    return 'arrived' as const;
  }
  return job.eta && job.eta.minutes <= 3 ? ('arriving' as const) : ('assigned' as const);
}

export const checklistProgress = (list: ChecklistItem[]) => ({
  done: list.filter(i => i.state === 'done').length,
  total: list.length,
});

export type CallOffView = 'none' | 'searching' | 'arranged' | 'skipped';

export function callOffView(
  job: Pick<JobTracking, 'call_off' | 'stage'>,
): CallOffView {
  if (job.stage === 'skipped') {
    return 'skipped';
  }
  const c: CallOff | null = job.call_off;
  return c ? c.state : 'none';
}

export const hasPendingBill = (job: Pick<JobTracking, 'material_bill'>) =>
  job.material_bill?.status === 'pending';
