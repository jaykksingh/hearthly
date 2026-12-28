// Static dummy data for the notifications inbox (PAR-SUP-03).
import { formatDate } from '@/shared/format/datetime';
import { at, DEMO_NOW } from '../earnings/data';
import { nextSaturdays } from '../growth/data';
import type { PartnerNotification } from './types';

const t2 = (en: string, hi: string) => ({ en, hi });
const camp = nextSaturdays()[0].at;

export const notifications: PartnerNotification[] = [
  {
    id: 'nt-1',
    kind: 'new_job',
    title: t2(
      'New job: Ceiling fan fitting Rs 249',
      'नया काम: पंखा लगाना ₹249',
    ),
    body: t2(
      '2.1 km away, today 4:30 PM. Accept quickly.',
      '2.1 किमी दूर · आज शाम 4:30। जल्दी स्वीकार करें।',
    ),
    at: new Date(DEMO_NOW - 2 * 60000).toISOString(),
    read: false,
    link: { type: 'home' },
  },
  {
    id: 'nt-2',
    kind: 'payout',
    title: t2('Money sent Rs 750', 'पैसा भेजा गया ₹750'),
    body: t2(
      'It reached your UPI. The tip is fully yours.',
      'आपके UPI में आ गया। टिप भी पूरी आपकी है।',
    ),
    at: at(0, 12, 15),
    read: false,
    link: { type: 'payouts' },
  },
  {
    id: 'nt-3',
    kind: 'verification',
    title: t2('Police verification done', 'पुलिस वेरिफ़िकेशन पूरा'),
    body: t2(
      'Congratulations! You can now take home jobs.',
      'बधाई हो! अब आप घर के काम ले सकते हैं।',
    ),
    at: at(1, 15, 0),
    read: false,
    link: { type: 'profile' },
  },
  {
    id: 'nt-4',
    kind: 'skill_test',
    title: t2('Skill test reminder', 'स्किल टेस्ट याद दिलाना'),
    body: t2(
      `The field camp is on ${formatDate(camp, 'en')}. Book now.`,
      `${formatDate(camp, 'hi')} को फ़ील्ड कैंप है। अभी बुक करें।`,
    ),
    at: at(2, 10, 0),
    read: true,
    link: { type: 'training' },
  },
  {
    id: 'nt-5',
    kind: 'demand',
    title: t2('More work in Diwali', 'दिवाली में ज़्यादा काम'),
    body: t2(
      'Lots of jobs are coming this weekend. Check your availability.',
      'इस हफ़्ते के आख़िर में बहुत काम आएँगे। अपनी उपलब्धता देख लें।',
    ),
    at: at(3, 9, 0),
    read: true,
    link: { type: 'availability' },
  },
];
