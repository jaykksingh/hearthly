// Static dummy data for the inbox. "Now" is Thu 29 Oct 2026, 6:40 AM IST.
import { NOW_ISO } from '../regular/data';
import type { AppNotification, NotificationPrefs } from './types';

export const NOW_MS = Date.parse(NOW_ISO);
const MIN = 60000;
const HOUR = 3600000;
const DAY = 86400000;
const ago = (ms: number) => new Date(NOW_MS - ms).toISOString();

/** The booking the booking-type notifications open. */
export const SAMPLE_BOOKING_ID = 'bk-sample-1';

export const NOTIFICATIONS: AppNotification[] = [
  {
    id: 'n1',
    kind: 'booking',
    title: { en: 'Ramesh Kumar is coming', hi: 'रमेश कुमार आ रहे हैं' },
    body: {
      en: 'Your electrician is assigned for the ceiling fan fitting.',
      hi: 'सीलिंग फैन लगाने के लिए आपका इलेक्ट्रीशियन तय हो गया है।',
    },
    created_at: ago(10 * MIN),
    read: false,
    deep_link: { type: 'booking', id: SAMPLE_BOOKING_ID },
  },
  {
    id: 'n2',
    kind: 'regular_help',
    title: {
      en: "Sunita can't come, Rekha is coming",
      hi: 'सुनीता नहीं आ पाएँगी, रेखा आ रही हैं',
    },
    body: {
      en: 'Rekha Devi, a verified substitute, will cook at 7:00 AM.',
      hi: 'रेखा देवी, एक जाँची हुई विकल्प कुक, सुबह 7:00 बजे खाना बनाएँगी।',
    },
    created_at: ago(HOUR),
    read: false,
    deep_link: { type: 'regular_help', id: 'reg-1' },
  },
  {
    id: 'n3',
    kind: 'bill',
    title: { en: 'Approve the bill', hi: 'बिल मंज़ूर करें' },
    body: {
      en: 'Ramesh uploaded a material bill. Approve it to continue.',
      hi: 'रमेश ने सामान का बिल डाला है। आगे बढ़ने के लिए मंज़ूर करें।',
    },
    created_at: ago(2 * HOUR),
    read: false,
    deep_link: { type: 'booking', id: SAMPLE_BOOKING_ID },
  },
  {
    id: 'n4',
    kind: 'payment',
    title: { en: 'Payment received', hi: 'भुगतान मिल गया' },
    body: {
      en: '₹199 paid by UPI for the switch change. Thank you.',
      hi: 'स्विच बदलने के लिए UPI से ₹199 का भुगतान मिला। धन्यवाद।',
    },
    created_at: ago(2 * DAY + 3 * HOUR),
    read: true,
    deep_link: { type: 'booking', id: SAMPLE_BOOKING_ID },
  },
  {
    id: 'n5',
    kind: 'offer',
    title: { en: 'Diwali slots are filling', hi: 'दिवाली के स्लॉट भर रहे हैं' },
    body: {
      en: 'Book deep cleaning before Sun, Nov 8.',
      hi: 'डीप क्लीनिंग रविवार, 8 नवंबर से पहले बुक करें।',
    },
    created_at: ago(3 * DAY + 5 * HOUR),
    read: true,
    deep_link: { type: 'packs' },
  },
];

export const DEFAULT_PREFS: NotificationPrefs = {
  booking_updates: true,
  regular_help: true,
  payments: true,
  offers: false,
};
