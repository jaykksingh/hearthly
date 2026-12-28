// Static dummy data and pure state helpers for the customer job screens
// (UI phase: no API, no providers). Screens keep the job in local state and
// move it with these functions.
import type { Text2 } from '@/types';
import type {
  CallOff,
  ChecklistItem,
  JobBill,
  JobStage,
  JobTracking,
  JobWorker,
  PayMethod,
  Receipt,
} from './types';

const t = (en: string, hi: string): Text2 => ({ en, hi });
const MIN = 60000;
const DAY = 24 * 60 * MIN;
const iso = (ms: number) => new Date(ms).toISOString();

export const TIPS_PAISE = [0, 2000, 5000, 10000];
export const GATE_CODE = '4827';
export const ETA_START_MIN = 12;

export const RAMESH: JobWorker = {
  name: 'Ramesh Kumar',
  trade: 'electrician',
  rating: 4.8,
  jobs_done: 312,
  years_experience: 6,
  verified: { aadhaar: true, police: true },
};
export const IMRAN: JobWorker = {
  name: 'Imran Sheikh',
  trade: 'electrician',
  rating: 4.7,
  jobs_done: 180,
  years_experience: 5,
  verified: { aadhaar: true, police: true },
};

export const JOB_TITLE = t(
  'Ceiling fan fitting × 2, Switch or socket change',
  'सीलिंग फैन फिटिंग × 2, स्विच या सॉकेट बदलना',
);
export const LABOUR_LINES = [
  { label: t('Ceiling fan fitting × 2', 'सीलिंग फैन फिटिंग × 2'), amount_paise: 49800 },
  { label: t('Switch change', 'स्विच बदलना'), amount_paise: 19900 },
];
export const MATERIAL_ITEMS = [
  { name: t('Fan clamp', 'फैन क्लैंप'), amount_paise: 6000 },
  { name: t('Wire, 3 m', 'तार, 3 मीटर'), amount_paise: 8000 },
];
export const MATERIAL_TOTAL_PAISE = 14000;

/** The bill shown after the job: labour Rs 697 + approved material Rs 140. */
export const BILL: JobBill = {
  booking_id: 'demo',
  finished_at: '2026-11-12T05:11:00.000Z', // 10:41 AM IST
  worker_name: RAMESH.name,
  lines: LABOUR_LINES,
  material: { status: 'approved', amount_paise: MATERIAL_TOTAL_PAISE },
  tip_options_paise: TIPS_PAISE,
  subtotal_paise: 83700,
};

export function newJob(bookingId: string, now: number): JobTracking {
  const start = Math.ceil((now + 20 * MIN) / (30 * MIN)) * 30 * MIN;
  return {
    booking_id: bookingId,
    ref: 'BK-48001',
    title: JOB_TITLE,
    scheduled_start: iso(start),
    stage: 'on_the_way',
    worker: RAMESH,
    eta: { minutes: ETA_START_MIN, distance_km: 2.1, updated_at: iso(now) },
    destination: 'Tower B',
    gate: { code: GATE_CODE, note: t('Show this code at the gate', 'गेट पर यह कोड दिखाएँ') },
    started_at: null,
    checklist: checklistFor('on_the_way', null),
    material_bill: null,
    fixed_price_paise: 69700,
    call_off: null,
    server_now: iso(now),
  };
}

/** One minute closer: ETA never goes below 1 min. */
export function tickEta(job: JobTracking, now: number): JobTracking {
  if (job.stage !== 'on_the_way' || !job.eta) {
    return job;
  }
  const minutes = Math.max(1, job.eta.minutes - 1);
  return {
    ...job,
    eta: {
      minutes,
      distance_km: Math.max(0.2, Math.round(2.1 * (minutes / ETA_START_MIN) * 10) / 10),
      updated_at: iso(now),
    },
  };
}

export function checklistFor(stage: JobStage, startedAt: number | null): ChecklistItem[] {
  const s = startedAt ?? 0;
  const finished = stage === 'awaiting_payment' || stage === 'paid';
  const started = stage === 'in_progress' || finished;
  const done = (at: number) => ({ state: 'done' as const, done_at: iso(at) });
  const cur = { state: 'current' as const, done_at: null };
  const todo = { state: 'todo' as const, done_at: null };
  return [
    { id: 'arrive', label: t('Arrived and gate code used', 'पहुँच गए और गेट कोड इस्तेमाल हुआ'), ...(started ? done(s) : cur) },
    { id: 'fan1', label: t('Ceiling fan 1 fitted', 'सीलिंग फैन 1 लग गया'), ...(started ? done(s + 15 * MIN) : todo) },
    {
      id: 'fan2',
      label: finished
        ? t('Ceiling fan 2 fitted', 'सीलिंग फैन 2 लग गया')
        : t('Ceiling fan 2 in progress', 'सीलिंग फैन 2 लग रहा है'),
      ...(finished ? done(s + 30 * MIN) : started ? cur : todo),
    },
    { id: 'switch', label: t('Switch or socket change', 'स्विच या सॉकेट बदलना'), ...(finished ? done(s + 37 * MIN) : todo) },
  ];
}

export type AdvanceResult = { job: JobTracking; blocked?: 'material_pending' };

/**
 * Demo "next step": on the way -> arrived -> in progress (material bill
 * arrives) -> done. Finishing with the bill unanswered is blocked. After a
 * call-off the next step hands the job to the substitute.
 */
export function advanceJob(job: JobTracking, now: number): AdvanceResult {
  if (job.stage === 'skipped' || job.stage === 'paid') {
    return { job };
  }
  if (job.call_off) {
    return {
      job: { ...job, call_off: null, worker: job.call_off.substitute?.worker ?? IMRAN, stage: 'arrived', eta: null },
    };
  }
  switch (job.stage) {
    case 'on_the_way':
      return { job: { ...job, stage: 'arrived', eta: null } };
    case 'arrived':
      return {
        job: {
          ...job,
          stage: 'in_progress',
          started_at: iso(now),
          checklist: checklistFor('in_progress', now),
          material_bill: {
            id: 'mb-1',
            status: 'pending',
            items: MATERIAL_ITEMS,
            total_paise: MATERIAL_TOTAL_PAISE,
            photo_url: null,
            question_asked: false,
            markup_paise: 0,
          },
        },
      };
    case 'in_progress':
      if (job.material_bill?.status === 'pending') {
        return { job, blocked: 'material_pending' };
      }
      return {
        job: {
          ...job,
          stage: 'awaiting_payment',
          checklist: checklistFor('awaiting_payment', new Date(job.started_at ?? now).getTime()),
        },
      };
    default:
      return { job };
  }
}

export function answerBill(
  job: JobTracking,
  action: 'approve' | 'reject' | 'question',
): JobTracking {
  const b = job.material_bill;
  if (!b) {
    return job;
  }
  if (action === 'question') {
    return { ...job, material_bill: { ...b, question_asked: true } };
  }
  return { ...job, material_bill: { ...b, status: action === 'approve' ? 'approved' : 'rejected' } };
}

/** The worker calls off; a substitute is arranged by `arrangeSubstitute`. */
export function callOffJob(job: JobTracking, now: number): JobTracking {
  if ((job.stage !== 'on_the_way' && job.stage !== 'arrived') || job.call_off) {
    return job;
  }
  return { ...job, call_off: callOffAt(now, false) };
}

export const arrangeSubstitute = (job: JobTracking, now: number): JobTracking =>
  job.call_off ? { ...job, call_off: callOffAt(new Date(job.call_off.called_off_at).getTime() || now, true) } : job;

export function callOffAt(calledAt: number, arranged: boolean): CallOff {
  const events: CallOff['events'] = [
    { at: iso(calledAt), label: t(`${RAMESH.name} called off for today`, `${RAMESH.name} ने आज आने से मना किया`) },
    { at: iso(calledAt + 2 * MIN), label: t('Offered to 5 verified electricians nearby', 'आस-पास के 5 वेरिफ़ाइड इलेक्ट्रीशियन को भेजा') },
  ];
  if (arranged) {
    events.push({ at: iso(calledAt + 6 * MIN), label: t(`${IMRAN.name} accepted`, `${IMRAN.name} ने हाँ कहा`) });
  }
  return {
    called_off_at: iso(calledAt),
    state: arranged ? 'arranged' : 'searching',
    substitute: arranged ? { worker: IMRAN, arriving_at: iso(calledAt + 55 * MIN) } : null,
    events,
    can_skip: true,
    guarantee: { applied: arranged, pays_regular_rate_only: true },
  };
}

export const skipJob = (job: JobTracking): JobTracking => ({ ...job, stage: 'skipped' });

/** Fixed demo call-off (substitute screen when opened without live state). */
export const DEMO_CALL_OFF_AT = Date.parse('2026-11-12T00:42:00.000Z'); // 6:12 AM IST

export const gatePassMessage = (name: string) =>
  `Hearthly gate pass for ${name}: code ${GATE_CODE}. Please let them in. Tower B.`;

export class PayFailure extends Error {
  code: 'PAYMENT_FAILED' | 'UPI_INVALID';
  constructor(code: 'PAYMENT_FAILED' | 'UPI_INVALID') {
    super(code);
    this.code = code;
  }
}

const UPI_ID = /^[a-zA-Z0-9._-]{2,}@[a-zA-Z][a-zA-Z0-9.-]{1,}$/;

/** Fake UPI hand-off: ~1 s, then success. A UPI ID with "fail" fails. */
export async function simulatePay(method: PayMethod, ms = 900): Promise<void> {
  await new Promise<void>(r => setTimeout(r, ms));
  if (method.type === 'upi_id') {
    const vpa = method.vpa.trim();
    if (!UPI_ID.test(vpa)) {
      throw new PayFailure('UPI_INVALID');
    }
    if (vpa.toLowerCase().includes('fail')) {
      throw new PayFailure('PAYMENT_FAILED');
    }
  }
}

export function makeReceipt(tipPaise: number, now: number): Receipt {
  return {
    booking_id: 'demo',
    upi_ref: '608712345678',
    paid_at: iso(now),
    amount_paise: BILL.subtotal_paise + tipPaise,
    tip_paise: tipPaise,
    job: t(`Electrician · ${RAMESH.name}`, `इलेक्ट्रीशियन · ${RAMESH.name}`),
    worker_name: RAMESH.name,
    trade: RAMESH.trade,
    rework_until: iso(now + 7 * DAY),
    whatsapp_sent: true,
    invoice_url: null,
  };
}
