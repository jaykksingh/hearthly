// Static dummy data for regular clients, training, skill test and referral (PAR-GRO).
import { at, DEMO_NOW } from '../earnings/data';
import type {
  ReferralView,
  RegularClientsView,
  SkillTestSlot,
  TrainingView,
} from './types';

const t2 = (en: string, hi: string) => ({ en, hi });

export function nextSaturdays(): SkillTestSlot[] {
  const day = new Date(DEMO_NOW + 330 * 60 * 1000).getUTCDay();
  const ahead = (6 - day + 7) % 7 || 7;
  return [ahead, ahead + 7].map((n, i) => ({
    id: `slot-${i + 1}`,
    at: at(-n, 10, 0),
    venue: t2(
      'Hearthly field camp, Greater Noida West',
      'हर्थली फ़ील्ड कैंप, ग्रेटर नोएडा वेस्ट',
    ),
  }));
}

export const regularClients: RegularClientsView = {
  month_paise: 1080000,
  payout_day: 1,
  substitute_name: 'रेखा देवी',
  clients: [
    {
      id: 'rc-1',
      name: t2('Anita', 'अनीता जी'),
      short_name: t2('Anita', 'अनीता'),
      frequency: 'daily',
      days: [0, 1, 2, 3, 4, 5, 6],
      slot: 'morning',
      start: '07:00',
      end: '09:00',
      address: t2('Tower B, Flat 1204', 'टावर B, फ़्लैट 1204'),
      rate_per_hour_paise: 18000,
      month_paise: 1080000,
    },
    {
      id: 'rc-2',
      name: t2('Sharma family', 'शर्मा परिवार'),
      short_name: t2('Sharma', 'शर्मा'),
      frequency: 'weekdays',
      days: [0, 1, 2, 3, 4],
      slot: 'evening',
      start: '18:00',
      end: '20:00',
      address: t2('Tower D, Flat 603', 'टावर D, फ़्लैट 603'),
      rate_per_hour_paise: null,
      month_paise: null,
    },
  ],
};

export const noRegularClients: RegularClientsView = {
  ...regularClients,
  month_paise: 0,
  clients: [],
  substitute_name: null,
};

export const training: TrainingView = {
  tier: 'helper',
  day_rate_paise: null,
  videos: [
    {
      id: 'tv-1',
      title: t2('Using the app', 'ऐप चलाना'),
      status: 'done',
      progress_pct: 100,
      minutes_left: null,
    },
    {
      id: 'tv-2',
      title: t2('Safety rules', 'सुरक्षा नियम'),
      status: 'done',
      progress_pct: 100,
      minutes_left: null,
    },
    {
      id: 'tv-3',
      title: t2('Behaving with customers', 'ग्राहक से व्यवहार'),
      status: 'in_progress',
      progress_pct: 70,
      minutes_left: 2,
    },
  ],
  skill_test: {
    status: 'not_booked',
    slots: nextSaturdays(),
    booked_slot_id: null,
  },
};

export const referral: ReferralView = {
  code: 'RAMESH7K',
  link: 'https://hearthly.in/r/RAMESH7K',
  joined_count: 2,
};
