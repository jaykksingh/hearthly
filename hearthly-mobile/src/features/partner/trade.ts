import type { IconName } from '@/shared/components';
import type { Trade } from '@/types';

export const TRADES: { id: Trade; icon: IconName }[] = [
  { id: 'house_help', icon: 'houseHelp' },
  { id: 'cook', icon: 'cook' },
  { id: 'electrician', icon: 'electrician' },
  { id: 'plumber', icon: 'plumber' },
  { id: 'carpenter', icon: 'carpenter' },
  { id: 'painter', icon: 'painter' },
  { id: 'mason', icon: 'mason' },
  { id: 'helper', icon: 'helper' },
  { id: 'party_helper', icon: 'partyHelper' },
];

/**
 * The API stores `experience_years` as an integer 0-50; the screen offers
 * ranges. Each range saves its lower bound.
 */
export const EXPERIENCE = [
  { id: 'lt1', years: 0 },
  { id: 'y1_3', years: 1 },
  { id: 'y3_5', years: 3 },
  { id: 'y5_10', years: 5 },
  { id: 'gt10', years: 10 },
] as const;

export type ExperienceId = (typeof EXPERIENCE)[number]['id'];

export function experienceIdFor(years: number | null): ExperienceId | null {
  if (years === null || years === undefined) {
    return null;
  }
  let found: ExperienceId = EXPERIENCE[0].id;
  for (const e of EXPERIENCE) {
    if (years >= e.years) {
      found = e.id;
    }
  }
  return found;
}

/** name@bank, as the API's UPI_INVALID check expects. */
export const isValidUpiFormat = (s: string) =>
  /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/.test(s.trim());
