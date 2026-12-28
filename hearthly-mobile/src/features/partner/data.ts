// Static dummy data for the partner screens (UI-only phase). Moved from the
// old in-memory mock API; times are relative to app start so "Today" and
// "Tomorrow" labels always make sense. Replace with real data later.
import type {
  PartnerDocument,
  PartnerProfile,
  PartnerProfileView,
} from '@/types';
import type {
  Availability,
  JobDetail,
  JobSummary,
  Offer,
  PartnerHome,
  ReviewStatus,
} from './types';

const HOUR = 3600000;
const DAY = 24 * HOUR;
const IST_MS = 330 * 60 * 1000;
const now = Date.now();
const iso = (ms: number) => new Date(ms).toISOString();

/** Next 16:30 IST that is at least two hours away. */
function nextSlotStart(nowMs: number): number {
  const istDay = Math.floor((nowMs + IST_MS) / DAY);
  let start = istDay * DAY + (16 * 60 + 30) * 60000 - IST_MS;
  if (start < nowMs + 2 * HOUR) {
    start += DAY;
  }
  return start;
}

const slotStart = nextSlotStart(now);

/** Seconds an offer stays open on screen (local countdown only). */
export const OFFER_SECONDS = 45;

// ---- Partner profile --------------------------------------------------------

export const partnerProfile: PartnerProfile = {
  user_id: 'partner-1',
  trade: 'electrician',
  experience_years: 5,
  work_area: 'Greater Noida West',
  referral_code: null,
  kyc_name: 'Ramesh Kumar',
  aadhaar_masked: 'XXXX XXXX 4821',
  aadhaar_status: 'passed',
  selfie_status: 'passed',
  police_consent_at: iso(now - 30 * DAY),
  police_status: 'passed',
  skill_test_status: 'passed',
  upi_id: 'ramesh@okbank',
  upi_name: 'Ramesh Kumar',
  upi_status: 'passed',
  status: 'approved',
  review_reason: null,
  helper_only: false,
  online: true,
  submitted_at: iso(now - 29 * DAY),
  approved_at: iso(now - 28 * DAY),
  created_at: iso(now - 40 * DAY),
  updated_at: iso(now - 28 * DAY),
};

export const partnerDocuments: PartnerDocument[] = [
  { type: 'aadhaar', status: 'valid', expires_at: null },
  { type: 'selfie', status: 'valid', expires_at: null },
  // Expires in 12 days, so the expiring-document banner shows.
  {
    type: 'police_verification',
    status: 'expiring',
    expires_at: iso(now + 12 * DAY),
  },
  { type: 'skill_certificate', status: 'valid', expires_at: null },
];

export const partnerProfileView: PartnerProfileView = {
  partner: partnerProfile,
  full_name: 'Ramesh Kumar',
  phone: '+918888888888',
  tier: 'trade',
  badges: [
    { key: 'phone', status: 'passed' },
    { key: 'aadhaar', status: 'passed' },
    { key: 'photo', status: 'passed' },
    { key: 'police', status: 'passed' },
    { key: 'skill', status: 'passed' },
    { key: 'upi', status: 'passed' },
  ],
  documents: partnerDocuments,
};

/** What the onboarding review screen shows in each state. */
export const reviewSamples: Record<
  ReviewStatus,
  Pick<
    PartnerProfile,
    | 'status'
    | 'police_status'
    | 'skill_test_status'
    | 'helper_only'
    | 'review_reason'
  >
> = {
  under_review: {
    status: 'under_review',
    police_status: 'pending',
    skill_test_status: 'pending',
    helper_only: false,
    review_reason: null,
  },
  approved: {
    status: 'approved',
    police_status: 'passed',
    skill_test_status: 'passed',
    helper_only: true,
    review_reason: null,
  },
  not_approved: {
    status: 'not_approved',
    police_status: 'failed',
    skill_test_status: 'pending',
    helper_only: false,
    review_reason: 'Police verification could not be completed.',
  },
};

/** Sample the onboarding flow fills in (name shown after the Aadhaar step). */
export const onboardingSample = {
  kycName: 'Ramesh Kumar',
  aadhaarMasked: 'XXXX XXXX 4821',
  upiName: 'Ramesh Kumar',
};

// ---- Jobs -------------------------------------------------------------------

const LOCATION = {
  society_name: 'Gaur City 2',
  tower: 'Tower 7',
  area: 'Greater Noida West',
};

export const sampleOffers: Offer[] = [
  {
    id: 'offer-1',
    status: 'offered',
    kind: 'auto',
    round: 1,
    server_now: iso(now),
    offered_at: iso(now),
    expires_at: iso(now + OFFER_SECONDS * 1000),
    seconds_left: OFFER_SECONDS,
    trade: 'electrician',
    trade_label: { en: 'Electrician', hi: 'इलेक्ट्रीशियन' },
    title: {
      en: 'Ceiling fan fitting, 2 fans',
      hi: 'सीलिंग फ़ैन लगाना, 2 पंखे',
    },
    payout_paise: 49800,
    distance_km: 2.1,
    slot: {
      start: iso(slotStart),
      end: iso(slotStart + 2 * HOUR),
      asap: false,
      days: 1,
    },
    location: LOCATION,
    items: [
      {
        name: { en: 'Ceiling fan fitting', hi: 'सीलिंग फ़ैन लगाना' },
        qty: 2,
        unit: 'item',
      },
    ],
    material_choice: 'customer_provides',
    has_photos: false,
    has_voice: true,
    is_substitute: false,
    listen: { locale: 'hi', key: 'partner_offer_intro' },
  },
  {
    id: 'offer-2',
    status: 'offered',
    kind: 'auto',
    round: 1,
    server_now: iso(now),
    offered_at: iso(now),
    expires_at: iso(now + OFFER_SECONDS * 1000),
    seconds_left: OFFER_SECONDS,
    trade: 'electrician',
    trade_label: { en: 'Electrician', hi: 'इलेक्ट्रीशियन' },
    title: {
      en: 'Switchboard repair, 1 board',
      hi: 'स्विच बोर्ड की मरम्मत, 1 बोर्ड',
    },
    payout_paise: 32000,
    distance_km: 3.4,
    slot: {
      start: iso(slotStart + DAY),
      end: iso(slotStart + DAY + HOUR),
      asap: false,
      days: 1,
    },
    location: {
      society_name: 'Ace City',
      tower: 'Tower B',
      area: 'Greater Noida West',
    },
    items: [
      {
        name: { en: 'Switchboard repair', hi: 'स्विच बोर्ड की मरम्मत' },
        qty: 1,
        unit: 'item',
      },
    ],
    material_choice: 'worker_buys_at_cost',
    has_photos: true,
    has_voice: false,
    is_substitute: false,
    listen: { locale: 'hi', key: 'partner_offer_intro' },
  },
];

const upcomingJob: JobDetail = {
  assignment_id: 'asg-1',
  booking_id: 'bkg-1',
  ref: 'BK-48213',
  status: 'assigned',
  outcome: 'upcoming',
  title: sampleOffers[0].title,
  trade_label: sampleOffers[0].trade_label,
  payout_paise: sampleOffers[0].payout_paise,
  slot: {
    start: sampleOffers[0].slot.start,
    end: sampleOffers[0].slot.end,
    asap: false,
  },
  location: LOCATION,
  customer: { first_name: 'Anita' },
  address: {
    society_name: 'Gaur City 2',
    tower: 'Tower 7',
    flat_no: '1204',
    house_no: null,
    street: '14th Avenue',
    area: 'Greater Noida West',
    city: 'Greater Noida',
    pincode: '201318',
    landmark: 'Near the central park gate',
    lat: 28.6139,
    lng: 77.4,
    gate_approval: 'gate_app',
  },
  items: sampleOffers[0].items,
  material_choice: 'customer_provides',
  notes: 'Please call from the gate. Fans are in the store room.',
  media: [
    {
      id: 'voice-1',
      kind: 'voice',
      url: 'audio/hi/customer-voice-note.m4a',
      duration_s: 12,
    },
  ],
  gate: {
    code: '7305',
    code_expires_at: iso(slotStart + 4 * HOUR),
    approval: 'gate_app',
  },
  is_substitute: false,
  call_off: { state: 'none' },
  can: { call_off: true },
};

const upcomingJob2: JobDetail = {
  ...upcomingJob,
  assignment_id: 'asg-2',
  booking_id: 'bkg-2',
  ref: 'BK-48230',
  title: { en: 'Tube light fitting, 3', hi: 'ट्यूब लाइट लगाना, 3' },
  payout_paise: 27000,
  slot: {
    start: iso(slotStart + 2 * DAY),
    end: iso(slotStart + 2 * DAY + HOUR),
    asap: false,
  },
  location: {
    society_name: 'Supertech Capetown',
    tower: 'Tower 2',
    area: 'Sector 74',
  },
  customer: { first_name: 'Rohit' },
  items: [
    {
      name: { en: 'Tube light fitting', hi: 'ट्यूब लाइट लगाना' },
      qty: 3,
      unit: 'item',
    },
  ],
  notes: null,
  media: [],
};

const doneJob: JobDetail = {
  ...upcomingJob,
  assignment_id: 'asg-3',
  booking_id: 'bkg-3',
  ref: 'BK-48102',
  status: 'completed',
  outcome: 'done',
  title: { en: 'MCB replacement, 2', hi: 'एमसीबी बदलना, 2' },
  payout_paise: 61000,
  slot: {
    start: iso(now - 3 * DAY),
    end: iso(now - 3 * DAY + HOUR),
    asap: false,
  },
  location: { society_name: 'Nirvana Country', tower: null, area: 'Sector 50' },
  customer: { first_name: 'Sunita' },
  address: null,
  gate: { code: null, code_expires_at: null, approval: 'guard_desk' },
  notes: null,
  media: [],
  can: { call_off: false },
};

const canceledJob: JobDetail = {
  ...doneJob,
  assignment_id: 'asg-4',
  booking_id: 'bkg-4',
  ref: 'BK-48190',
  status: 'canceled',
  outcome: 'canceled',
  title: { en: 'Tap repair, 1 tap', hi: 'नल की मरम्मत, 1 नल' },
  trade_label: { en: 'Plumber', hi: 'प्लंबर' },
  payout_paise: 35000,
  slot: {
    start: iso(now - 26 * HOUR),
    end: iso(now - 25 * HOUR),
    asap: false,
  },
  location: {
    society_name: 'Gaur City 1',
    tower: 'Tower 3',
    area: 'Greater Noida West',
  },
  customer: { first_name: 'Meena' },
};

export const jobDetails: JobDetail[] = [
  upcomingJob,
  upcomingJob2,
  doneJob,
  canceledJob,
];

export const findJob = (id: string | undefined): JobDetail =>
  jobDetails.find(j => j.assignment_id === id) ?? jobDetails[0];

export const findOffer = (id: string | undefined): Offer =>
  sampleOffers.find(o => o.id === id) ?? sampleOffers[0];

const summarise = (j: JobDetail): JobSummary => ({
  assignment_id: j.assignment_id,
  booking_id: j.booking_id,
  ref: j.ref,
  status: j.status,
  outcome: j.outcome,
  title: j.title,
  trade_label: j.trade_label,
  payout_paise: j.payout_paise,
  slot: j.slot,
  location: j.location,
});

export const upcomingJobs: JobSummary[] = [upcomingJob, upcomingJob2].map(
  summarise,
);
export const pastJobs: JobSummary[] = [doneJob, canceledJob].map(summarise);

export const partnerHome: PartnerHome = {
  partner: {
    online: true,
    radius_km: 5,
    trade: 'electrician',
    tier: 'trade',
    job_types: ['electrician'],
    approved: true,
  },
  today: {
    date: iso(now).slice(0, 10),
    earnings_paise: 129800,
    jobs_count: 2,
  },
  offers: sampleOffers,
  next_job: upcomingJobs[0],
  availability_configured: true,
  location_needed: false,
  server_now: iso(now),
};

export const partnerAvailability: Availability = {
  configured: true,
  days: [1, 2, 3, 4, 5, 6].map(weekday => ({
    weekday,
    start: '07:00',
    end: '19:00',
  })),
  radius_km: 5,
  job_types: ['electrician'],
  allowed_job_types: ['electrician', 'helper'],
};
