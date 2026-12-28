// Static dummy data for help and support.
import type { FaqTopic, Ticket } from './types';

/** The booking "Report a problem" is opened from (mockup: Thu, Oct 29). */
export const REPORT_CONTEXT = {
  booking_label: { en: 'Electrician · Ramesh Kumar · Thu, Oct 29', hi: 'इलेक्ट्रीशियन · रमेश कुमार · गुरु, 29 अक्टूबर' },
};

export const NEXT_TICKET_REF = 'HT-1043';

export const FAQ_TOPICS: FaqTopic[] = [
  {
    id: 'booking',
    title: { en: 'Booking and timing', hi: 'बुकिंग और समय' },
    items: [
      {
        id: 'booking-1',
        q: { en: 'How do I change the time of a booking?', hi: 'बुकिंग का समय कैसे बदलूँ?' },
        a: {
          en: 'Open the booking and tap Reschedule. It is free until a worker is assigned.',
          hi: 'बुकिंग खोलकर "समय बदलें" दबाएँ। कारीगर तय होने तक यह मुफ़्त है।',
        },
      },
      {
        id: 'booking-2',
        q: { en: 'What if the worker is late?', hi: 'कारीगर देर से आए तो क्या करें?' },
        a: {
          en: 'You can see the worker on the way in the booking. If they are more than 30 minutes late, call us and we will send someone else.',
          hi: 'बुकिंग में आप कारीगर को आते हुए देख सकते हैं। 30 मिनट से ज़्यादा देर हो तो हमें फ़ोन करें, हम दूसरा कारीगर भेजेंगे।',
        },
      },
      {
        id: 'booking-3',
        q: { en: 'Can I cancel a booking?', hi: 'क्या मैं बुकिंग रद्द कर सकता हूँ?' },
        a: {
          en: 'Yes. It is free before a worker is assigned. After that a small fee of ₹50 applies.',
          hi: 'हाँ। कारीगर तय होने से पहले यह मुफ़्त है। उसके बाद ₹50 का छोटा शुल्क लगता है।',
        },
      },
    ],
  },
  {
    id: 'payments',
    title: { en: 'Payments and refunds', hi: 'भुगतान और रिफ़ंड' },
    items: [
      {
        id: 'payments-1',
        q: { en: 'How do I pay?', hi: 'भुगतान कैसे करूँ?' },
        a: {
          en: 'Pay by UPI after the job is done. Material is paid at cost, only after you approve the bill.',
          hi: 'काम पूरा होने के बाद UPI से भुगतान करें। सामान की लागत बिल मंज़ूर करने के बाद ही देनी होती है।',
        },
      },
      {
        id: 'payments-2',
        q: { en: 'When will I get my refund?', hi: 'रिफ़ंड कब मिलेगा?' },
        a: {
          en: 'Refunds reach your UPI account in 3 to 5 working days after we approve them.',
          hi: 'मंज़ूरी के बाद रिफ़ंड 3 से 5 कार्य दिवस में आपके UPI खाते में आ जाता है।',
        },
      },
    ],
  },
  {
    id: 'safety',
    title: { en: 'Safety and verification', hi: 'सुरक्षा और जाँच' },
    items: [
      {
        id: 'safety-1',
        q: { en: 'Are workers verified?', hi: 'क्या कारीगरों की जाँच होती है?' },
        a: {
          en: 'Every worker passes Aadhaar, selfie and police verification before taking jobs.',
          hi: 'हर कारीगर काम लेने से पहले आधार, सेल्फ़ी और पुलिस जाँच से गुज़रता है।',
        },
      },
      {
        id: 'safety-2',
        q: { en: 'I feel unsafe. What do I do?', hi: 'मुझे असुरक्षित लग रहा है, क्या करूँ?' },
        a: {
          en: 'Call 112 right away. Then tell us from the booking so we can act on it.',
          hi: 'तुरंत 112 पर फ़ोन करें। फिर बुकिंग से हमें बताएँ ताकि हम कार्रवाई कर सकें।',
        },
      },
    ],
  },
  {
    id: 'regular',
    title: { en: 'Regular help and substitutes', hi: 'नियमित मदद और विकल्प' },
    items: [
      {
        id: 'regular-1',
        q: { en: 'What if my regular cook cannot come?', hi: 'नियमित कुक न आ पाए तो?' },
        a: {
          en: 'We send a verified substitute and tell you before they arrive. That is our guarantee.',
          hi: 'हम एक जाँचा हुआ विकल्प भेजते हैं और आने से पहले आपको बता देते हैं। यह हमारी गारंटी है।',
        },
      },
      {
        id: 'regular-2',
        q: { en: 'How do I skip a day or pause?', hi: 'एक दिन की छुट्टी या रोक कैसे लगाऊँ?' },
        a: {
          en: 'Open Regular help from Home or Bookings, then choose Skip a day or Pause. Skipped days are not charged.',
          hi: 'होम या बुकिंग से "नियमित मदद" खोलें, फिर "एक दिन छोड़ें" या "रोकें" चुनें। छोड़े गए दिन का पैसा नहीं लगता।',
        },
      },
    ],
  },
  {
    id: 'account',
    title: { en: 'Account', hi: 'खाता' },
    items: [
      {
        id: 'account-1',
        q: { en: 'How do I change my language?', hi: 'भाषा कैसे बदलूँ?' },
        a: { en: 'Go to Account and pick English or हिन्दी.', hi: 'खाता में जाकर English या हिन्दी चुनें।' },
      },
      {
        id: 'account-2',
        q: { en: 'How do I delete my account?', hi: 'अपना खाता कैसे हटाऊँ?' },
        a: {
          en: 'Account, then Delete account. You need to have no open bookings.',
          hi: 'खाता में "खाता हटाएँ" चुनें। इसके लिए कोई बुकिंग खुली नहीं होनी चाहिए।',
        },
      },
    ],
  },
];

export const TICKETS: Ticket[] = [
  {
    id: 'tk-1041',
    ref: 'HT-1041',
    booking_id: 'bk-sample-1',
    booking_label: 'Electrician · Ramesh Kumar',
    category: 'overcharged',
    resolution: 'refund',
    status: 'in_progress',
    created_at: '2026-10-28T16:20:00+05:30',
    messages: [
      { id: 'm1', from: 'you', body: 'The wire bill is higher than the shop price.', at: '2026-10-28T16:20:00+05:30' },
      {
        id: 'm2',
        from: 'support',
        body: 'Thanks for telling us. We are checking the bill with Ramesh and will update you on the refund within 2 hours.',
        at: '2026-10-28T17:05:00+05:30',
      },
    ],
  },
  {
    id: 'tk-1038',
    ref: 'HT-1038',
    booking_id: null,
    booking_label: 'Cook · Sunita Devi',
    category: 'other',
    resolution: null,
    status: 'resolved',
    created_at: '2026-10-20T09:10:00+05:30',
    messages: [
      { id: 'm3', from: 'you', body: 'The cook came 30 minutes late twice this week.', at: '2026-10-20T09:10:00+05:30' },
      {
        id: 'm4',
        from: 'support',
        body: 'Sorry about that. We spoke to Sunita and moved her slot to 7:00 AM. Please tell us if it happens again.',
        at: '2026-10-21T10:00:00+05:30',
      },
    ],
  },
];
