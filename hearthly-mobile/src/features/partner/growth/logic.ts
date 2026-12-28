import type {
  RegularClient,
  SkillTest,
  TrainingVideo,
  TrainingView,
} from './types';

export function videoProgress(videos: TrainingVideo[]): {
  done: number;
  total: number;
  pct: number;
} {
  const done = videos.filter(v => v.status === 'done').length;
  const total = videos.length;
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
}

/** First video the partner should watch next, or null when all are done. */
export const nextVideo = (videos: TrainingVideo[]): TrainingVideo | null =>
  videos.find(v => v.status === 'in_progress') ??
  videos.find(v => v.status === 'todo') ??
  null;

/**
 * Tier rules (PAR-GRO-03): Helper until the skill test is passed; then Trade,
 * with the day rate. A Trade tier without a rate still shows Trade.
 */
export function tierState(
  t: Pick<TrainingView, 'tier' | 'skill_test' | 'day_rate_paise'>,
): {
  tier: 'helper' | 'trade';
  dayRatePaise: number | null;
} {
  const trade = t.tier === 'trade' || t.skill_test.status === 'passed';
  return {
    tier: trade ? 'trade' : 'helper',
    dayRatePaise: trade ? t.day_rate_paise : null,
  };
}

export type TestPhase = 'book' | 'booked' | 'passed';

export const testPhase = (s: SkillTest): TestPhase =>
  s.status === 'passed' ? 'passed' : s.booked_slot_id ? 'booked' : 'book';

/** Rows morning and evening, columns Monday..Sunday. */
export function scheduleGrid(
  clients: RegularClient[],
): { slot: 'morning' | 'evening'; cells: (RegularClient | null)[] }[] {
  return (['morning', 'evening'] as const).map(slot => ({
    slot,
    cells: Array.from(
      { length: 7 },
      (_, d) =>
        clients.find(c => c.slot === slot && c.days.includes(d)) ?? null,
    ),
  }));
}

/** "07:00" to a Date-free "7:00 AM" / Hindi period, via a fixed IST ISO. */
export const clockToIso = (hhmm: string): string => {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(Date.UTC(2026, 0, 1, h, m) - 330 * 60000).toISOString();
};
