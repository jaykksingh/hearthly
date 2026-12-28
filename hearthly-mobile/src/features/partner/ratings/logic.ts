import type { RatingsView } from './types';

/** The average is hidden until the partner has this many ratings (PAR-SUP-01). */
export const MIN_RATINGS_FOR_AVERAGE = 5;

export const showAverage = (r: Pick<RatingsView, 'average' | 'count'>) =>
  r.average !== null && r.count >= MIN_RATINGS_FOR_AVERAGE;

/** Bar width in percent for one star level. */
export function barPercent(count: number, distribution: number[]): number {
  const total = distribution.reduce((s, n) => s + n, 0);
  return total === 0 ? 0 : Math.round((count / total) * 100);
}

/** Whole stars to fill in a 5-star row for an average like 4.8. */
export const filledStars = (avg: number): number =>
  Math.max(0, Math.min(5, Math.round(avg)));
