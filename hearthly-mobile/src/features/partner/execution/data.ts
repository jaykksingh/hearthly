// Static dummy data for the job execution screens (UI only phase).
import type { ChecklistItem, ExecJob } from './types';

export const SAMPLE_JOB: ExecJob = {
  assignment_id: 'sample-job',
  title: {
    en: 'Ceiling fan fitting, 2 fans',
    hi: 'सीलिंग फ़ैन लगाना, 2 पंखे',
  },
  customer: { en: 'Anita', hi: 'अनीता' },
  customer_call_number: '+918000000000',
  society: 'Gaur City 2',
  tower: 'Tower 7',
  flat: '1204',
  area: 'Greater Noida West',
  city: 'Greater Noida',
  lat: 28.6139,
  lng: 77.4,
  gate_code: '7305',
  payout_paise: 49800,
  items: [
    {
      name: { en: 'Ceiling fan fitting', hi: 'सीलिंग फ़ैन लगाना' },
      qty: 2,
    },
  ],
  slot_in_min: 10,
};

/** Start code the customer shows (checked locally). */
export const START_CODE = '4821';
export const MAX_CODE_TRIES = 5;

export const ETA_MINUTES = 12;
export const DISTANCE_KM = 1.4;
export const GEOFENCE_DISTANCE_M = 180;

/** Demo timings in ms. */
export const DEMO = {
  billApprovalMs: 4000,
  paymentMs: 3000,
  sosSendMs: 800,
  /** A bill of this size or more gets a customer question. */
  questionBillPaise: 200000,
  tipPaise: 5000,
  earlierTodayPaise: 36100,
};

export const CHECKLIST: ChecklistItem[] = [
  {
    id: 'check-site',
    label: {
      en: 'Check the work area with the customer',
      hi: 'ग्राहक के साथ काम की जगह देखी',
    },
    done: false,
  },
  {
    id: 'fan-1',
    label: { en: 'Fit fan 1', hi: 'पंखा 1 लगाया' },
    done: false,
  },
  {
    id: 'fan-2',
    label: { en: 'Fit fan 2', hi: 'पंखा 2 लगाया' },
    done: false,
  },
  {
    id: 'clean-up',
    label: {
      en: 'Clean up and pack the tools',
      hi: 'सफ़ाई की और औज़ार समेटे',
    },
    done: false,
  },
];
