// Static dummy data for the Earnings and Payouts screens (PAR-ERN).
// Demo clock: Thursday 12 Nov 2026, 6:45 PM IST, so every run looks the same.
import type { EarningLine, EarningsSummary, PayoutHistory } from './types';

export const DEMO_NOW = Date.parse('2026-11-12T13:15:00.000Z');

const DAY = 86400000;
const IST_MS = 330 * 60 * 1000;
const t2 = (en: string, hi: string) => ({ en, hi });

/** ISO time of `daysAgo` at the given IST clock time (relative to DEMO_NOW). */
export function at(daysAgo: number, h: number, m = 0): string {
  const istDayStart = Math.floor((DEMO_NOW + IST_MS) / DAY) * DAY - IST_MS;
  return new Date(
    istDayStart - daysAgo * DAY + (h * 60 + m) * 60000,
  ).toISOString();
}

const POOL = [
  t2('Ceiling fan fitting', 'पंखा लगाना'),
  t2('Switchboard repair', 'स्विचबोर्ड ठीक करना'),
  t2('Light fitting, 4 points', 'लाइट लगाना, 4 जगह'),
  t2('Inverter wiring check', 'इन्वर्टर वायरिंग जाँच'),
  t2('Geyser installation', 'गीज़र लगाना'),
];

// Daily earnings in rupees for days 0..6 ago (day 2 is a day off).
const WEEK = [1198, 820, 0, 1050, 1420, 1650, 820];
const EARLIER = [900, 1100, 0, 1300, 780, 1000, 1250];

function buildLines(): EarningLine[] {
  const lines: EarningLine[] = [
    {
      id: 'ln-today-1',
      title: t2('Diwali lights · 3 hours', 'दिवाली झालर · 3 घंटे'),
      at: at(0, 13, 0),
      amount_paise: 75000,
      material_refund_paise: 0,
      status: 'sent',
      paid_at: at(0, 13, 5),
      due_by: null,
    },
    {
      id: 'ln-today-2',
      title: t2('Ceiling fan fitting', 'पंखा लगाना'),
      at: at(0, 17, 0),
      amount_paise: 24900,
      material_refund_paise: 14000,
      status: 'sent',
      paid_at: at(0, 17, 10),
      due_by: null,
    },
    {
      id: 'ln-today-3',
      title: t2('MCB repair', 'MCB ठीक करना'),
      at: at(0, 18, 30),
      amount_paise: 19900,
      material_refund_paise: 0,
      status: 'scheduled',
      paid_at: null,
      due_by: at(0, 19, 0),
    },
  ];
  const daily = [...WEEK, ...EARLIER, ...EARLIER, ...EARLIER, ...EARLIER];
  for (let d = 1; d < 40; d++) {
    const rupees = daily[d];
    if (!rupees) {
      continue;
    }
    const first =
      rupees >= 1000 ? Math.round((rupees * 0.6) / 10) * 10 : rupees;
    const parts = first === rupees ? [rupees] : [first, rupees - first];
    parts.forEach((amt, i) => {
      const h = i === 0 ? 11 : 16;
      lines.push({
        id: `ln-${d}-${i}`,
        title: POOL[(d + i) % POOL.length],
        at: at(d, h, 30),
        amount_paise: amt * 100,
        material_refund_paise: 0,
        status: 'sent',
        paid_at: at(d, h, 50),
        due_by: null,
      });
    });
  }
  return lines.sort((a, b) => (a.at < b.at ? 1 : -1));
}

export const UPI_MASKED = 'ramesh•••@okhdfc';

export const earnings: EarningsSummary = {
  upi_masked: UPI_MASKED,
  lines: buildLines(),
  accident_cover_active: true,
  eshram: 'none',
};

/** A partner with no jobs yet. */
export const emptyEarnings: EarningsSummary = { ...earnings, lines: [] };

export const payouts: PayoutHistory = {
  upi_masked: UPI_MASKED,
  items: [
    {
      id: 'po-5',
      amount_paise: 75000,
      status: 'sent',
      at: at(0, 12, 15),
      utr: 'UPI4411093305',
      failure_reason: null,
    },
    {
      id: 'po-4',
      amount_paise: 45000,
      status: 'failed',
      at: at(1, 17, 40),
      utr: 'UPI4410827761',
      failure_reason: t2(
        'Problem with the UPI ID. We will send it again as soon as you fix it.',
        'UPI ID में गड़बड़ है। ठीक करते ही पैसा दोबारा भेज देंगे।',
      ),
    },
    {
      id: 'po-3',
      amount_paise: 115000,
      status: 'sent',
      at: at(1, 14, 30),
      utr: 'UPI4410651298',
      failure_reason: null,
    },
    {
      id: 'po-2',
      amount_paise: 90000,
      status: 'sent',
      at: at(2, 18, 5),
      utr: 'UPI4409875512',
      failure_reason: null,
    },
    {
      id: 'po-1',
      amount_paise: 65000,
      status: 'sent',
      at: at(2, 11, 20),
      utr: 'UPI4409402187',
      failure_reason: null,
    },
  ],
};

export const emptyPayouts: PayoutHistory = { ...payouts, items: [] };

export const STATEMENT_URL = 'https://hearthly.in/statements/partner-demo.pdf';
