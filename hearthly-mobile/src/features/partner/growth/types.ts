// Shapes for regular clients, training, skill test and referral (PAR-GRO).
import type { Text2 } from '@/types';

export type RegularClient = {
  id: string;
  name: Text2;
  /** Short label used in the weekly grid. */
  short_name: Text2;
  frequency: 'daily' | 'weekdays';
  /** Monday = 0 .. Sunday = 6. */
  days: number[];
  slot: 'morning' | 'evening';
  start: string;
  end: string;
  address: Text2;
  rate_per_hour_paise: number | null;
  month_paise: number | null;
};

export type RegularClientsView = {
  month_paise: number;
  /** Day of month the plan pays out. */
  payout_day: number;
  clients: RegularClient[];
  /** Verified cook who covers on leave days. */
  substitute_name: string | null;
};

export type TrainingVideo = {
  id: string;
  title: Text2;
  status: 'done' | 'in_progress' | 'todo';
  progress_pct: number;
  minutes_left: number | null;
};

export type SkillTestSlot = {
  id: string;
  at: string;
  venue: Text2;
};

export type SkillTest = {
  status: 'not_booked' | 'booked' | 'passed';
  slots: SkillTestSlot[];
  booked_slot_id: string | null;
};

export type TrainingView = {
  tier: 'helper' | 'trade';
  /** Set once the partner is on the Trade tier. */
  day_rate_paise: number | null;
  videos: TrainingVideo[];
  skill_test: SkillTest;
};

export type ReferralView = {
  code: string;
  link: string;
  joined_count: number;
};
