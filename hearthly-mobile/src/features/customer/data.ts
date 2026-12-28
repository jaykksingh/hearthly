// Static dummy data for the customer screens (UI-only, no backend). Realistic
// Indian sample data: Noida and Gurugram addresses, prices in paise.
import type {
  Address,
  Booking,
  BookingPrice,
  BookingPriceLine,
  BookingStatus,
  BookingSummary,
  CancelPolicy,
  Category,
  CustomerProfile,
  DeletionRequest,
  Draft,
  GateApproval,
  HomeData,
  Pack,
  Service,
  Society,
  Text2,
} from './types';

const t = (en: string, hi: string): Text2 => ({ en, hi });
const HOUR = 3600000;
const DAY = 86400000;
const IST = 330 * 60000;
const NOW = Date.now();
const iso = (ms: number) => new Date(ms).toISOString();
/** IST calendar date (YYYY-MM-DD) of an instant. */
export const istDate = (ms: number) =>
  new Date(ms + IST).toISOString().slice(0, 10);

export const CONVENIENCE_FEE_PAISE = 4900;
export const CANCEL_FEE_PAISE = 5000;
export const SITE_VISIT_PAISE = 9900;
export const QUOTE_PAISE = 450000;
export const GATE_CODE = '7305';

// ---- Catalogue ---------------------------------------------------------------

type Def = {
  slug: string;
  en: string;
  hi: string;
  desc?: [string, string];
  unit: Service['unit'];
  mode: Service['mode'];
  min: number;
  max: number;
  paise: number | null;
};

const CATS: {
  slug: string;
  en: string;
  hi: string;
  icon: string;
  modes: Category['booking_modes'];
  services: Def[];
}[] = [
  {
    slug: 'house_help',
    en: 'House help',
    hi: 'घर की सफाई',
    icon: 'spray-can',
    modes: ['by_time'],
    services: [
      {
        slug: 'sweeping-mopping',
        en: 'Sweeping and mopping',
        hi: 'झाड़ू-पोछा',
        unit: 'hour',
        mode: 'by_time',
        min: 1,
        max: 4,
        paise: 15000,
      },
      {
        slug: 'utensils',
        en: 'Utensils',
        hi: 'बर्तन',
        unit: 'hour',
        mode: 'by_time',
        min: 1,
        max: 3,
        paise: 14000,
      },
    ],
  },
  {
    slug: 'cook',
    en: 'Cook',
    hi: 'रसोइया',
    icon: 'cooking-pot',
    modes: ['by_time'],
    services: [
      {
        slug: 'home-cook',
        en: 'Home cook',
        hi: 'घर का खाना बनाना',
        unit: 'hour',
        mode: 'by_time',
        min: 1,
        max: 5,
        paise: 22000,
      },
    ],
  },
  {
    slug: 'electrician',
    en: 'Electrician',
    hi: 'इलेक्ट्रीशियन',
    icon: 'zap',
    modes: ['fixed', 'by_time', 'quote'],
    services: [
      {
        slug: 'fan-install',
        en: 'Ceiling fan install',
        hi: 'सीलिंग पंखा लगाना',
        desc: ['Fan supplied by you', 'पंखा आपका होना चाहिए'],
        unit: 'item',
        mode: 'fixed',
        min: 0,
        max: 6,
        paise: 29900,
      },
      {
        slug: 'switch-replace',
        en: 'Switch or socket replacement',
        hi: 'स्विच या सॉकेट बदलना',
        unit: 'item',
        mode: 'fixed',
        min: 0,
        max: 10,
        paise: 14900,
      },
      {
        slug: 'tube-light',
        en: 'Tube light or bulb fitting',
        hi: 'ट्यूब लाइट या बल्ब लगाना',
        unit: 'item',
        mode: 'fixed',
        min: 0,
        max: 10,
        paise: 9900,
      },
      {
        slug: 'mcb-replace',
        en: 'MCB replacement',
        hi: 'एमसीबी बदलना',
        unit: 'item',
        mode: 'fixed',
        min: 0,
        max: 4,
        paise: 34900,
      },
      {
        slug: 'electrician-hourly',
        en: 'Electrician by the hour',
        hi: 'इलेक्ट्रीशियन घंटे के हिसाब से',
        unit: 'hour',
        mode: 'by_time',
        min: 1,
        max: 8,
        paise: 29900,
      },
    ],
  },
  {
    slug: 'plumber',
    en: 'Plumber',
    hi: 'प्लंबर',
    icon: 'droplet',
    modes: ['fixed', 'by_time'],
    services: [
      {
        slug: 'tap-repair',
        en: 'Tap repair or replacement',
        hi: 'नल ठीक करना या बदलना',
        unit: 'item',
        mode: 'fixed',
        min: 0,
        max: 6,
        paise: 24900,
      },
      {
        slug: 'plumber-hourly',
        en: 'Plumber by the hour',
        hi: 'प्लंबर घंटे के हिसाब से',
        unit: 'hour',
        mode: 'by_time',
        min: 1,
        max: 8,
        paise: 27900,
      },
    ],
  },
  {
    slug: 'carpenter',
    en: 'Carpenter',
    hi: 'कारपेंटर',
    icon: 'ruler',
    modes: ['fixed', 'by_time'],
    services: [
      {
        slug: 'door-lock',
        en: 'Door lock fitting',
        hi: 'दरवाज़े का ताला लगाना',
        unit: 'item',
        mode: 'fixed',
        min: 0,
        max: 4,
        paise: 29900,
      },
      {
        slug: 'carpenter-hourly',
        en: 'Carpenter by the hour',
        hi: 'कारपेंटर घंटे के हिसाब से',
        unit: 'hour',
        mode: 'by_time',
        min: 1,
        max: 8,
        paise: 29900,
      },
    ],
  },
  {
    slug: 'painter',
    en: 'Painter',
    hi: 'पेंटर',
    icon: 'paint-roller',
    modes: ['quote'],
    services: [
      {
        slug: 'wall-painting',
        en: 'Wall painting',
        hi: 'दीवार की पुताई',
        unit: 'visit',
        mode: 'fixed',
        min: 1,
        max: 1,
        paise: null,
      },
    ],
  },
  {
    slug: 'mason',
    en: 'Mason',
    hi: 'राजमिस्त्री',
    icon: 'brick-wall',
    modes: ['crew_day'],
    services: [
      {
        slug: 'mason-day',
        en: 'Skilled mason, per day',
        hi: 'राजमिस्त्री, प्रति दिन',
        unit: 'day',
        mode: 'by_time',
        min: 1,
        max: 7,
        paise: 120000,
      },
      {
        slug: 'helper-day',
        en: 'Helper, per day',
        hi: 'हेल्पर, प्रति दिन',
        unit: 'day',
        mode: 'by_time',
        min: 1,
        max: 7,
        paise: 70000,
      },
    ],
  },
  {
    slug: 'party_helper',
    en: 'Party helper',
    hi: 'पार्टी हेल्पर',
    icon: 'party-popper',
    modes: ['by_time'],
    services: [
      {
        slug: 'party-help',
        en: 'Party help',
        hi: 'पार्टी में मदद',
        unit: 'hour',
        mode: 'by_time',
        min: 3,
        max: 10,
        paise: 18000,
      },
    ],
  },
];

const toService = (d: Def): Service => ({
  id: `svc-${d.slug}`,
  slug: d.slug,
  name: t(d.en, d.hi),
  description: d.desc ? t(d.desc[0], d.desc[1]) : null,
  unit: d.unit,
  mode: d.mode,
  min_qty: d.min,
  max_qty: d.max,
  price:
    d.paise == null
      ? null
      : {
          customer_paise: d.paise,
          base_customer_paise: d.paise,
          surge: null,
        },
});

/** Every category with its services and rate card. */
export const CATEGORIES: Category[] = CATS.map(c => ({
  id: `cat-${c.slug}`,
  slug: c.slug,
  name: t(c.en, c.hi),
  icon: c.icon,
  booking_modes: c.modes,
  services: c.services.map(toService),
}));

export const getCategory = (slug: string): Category | undefined =>
  CATEGORIES.find(c => c.slug === slug);

/** Evening demand surge, 18:00 to 22:00 IST, electrician and plumber. */
export const SURGE_LABEL = t('Evening demand +15%', 'शाम की माँग +15%');
export const SATURDAY_SURGE_LABEL = t(
  'Saturday demand +15%',
  'शनिवार की माँग +15%',
);

// ---- Packs -------------------------------------------------------------------

export const PACKS: Pack[] = [
  {
    id: 'pack-diwali',
    slug: 'diwali-deep-clean',
    name: t('Diwali home refresh', 'दिवाली घर की सफाई'),
    description: t(
      'Deep cleaning plus festive lights fitted before the big day.',
      'गहरी सफाई और त्योहार की लाइटें, दिवाली से पहले।',
    ),
    season_label: t('Diwali', 'दिवाली'),
    starts_at: iso(NOW - 5 * DAY),
    ends_at: iso(NOW + 10 * DAY),
    price_paise: 99900,
    mrp_paise: 129900,
    surge: null,
    price_with_surge_paise: 99900,
    items: [
      {
        service_id: 'svc-sweeping-mopping',
        name: t('Sweeping and mopping', 'झाड़ू-पोछा'),
        qty: 4,
      },
      {
        service_id: 'svc-tube-light',
        name: t('Tube light or bulb fitting', 'ट्यूब लाइट या बल्ब लगाना'),
        qty: 5,
      },
    ],
    slots: Array.from({ length: 7 }, (_, i) => ({
      date: istDate(NOW + i * DAY),
      remaining: i === 2 ? 0 : 12 - i,
      sold_out: i === 2,
    })),
  },
];

export const getPack = (slug: string): Pack | undefined =>
  PACKS.find(p => p.slug === slug);

// ---- Home --------------------------------------------------------------------

export const HOME: Omit<HomeData, 'default_address'> = {
  categories: CATEGORIES.map(c => ({
    slug: c.slug,
    name: c.name,
    icon: c.icon,
  })),
  festival: {
    label: t('Diwali', 'दिवाली'),
    ends_at: PACKS[0].ends_at,
    pack_count: PACKS.length,
  },
  regular_help: null,
};

// ---- Customer, addresses, societies -------------------------------------------

export const PROFILE: CustomerProfile = {
  name: 'Aarav Sharma',
  phone: '9876543210',
  email: 'aarav.sharma@example.com',
  whatsappOptIn: true,
};

export const ADDRESSES: Address[] = [
  {
    id: 'addr-1',
    user_id: 'cust-1',
    kind: 'flat',
    label: 'Home',
    society_name: 'Ace City',
    tower: 'B',
    flat_no: '1204',
    area: 'Greater Noida West',
    city: 'Noida',
    pincode: '201318',
    gate_approval: 'gate_app',
    is_default: true,
    created_at: '2026-09-01T09:00:00.000Z',
    updated_at: '2026-09-01T09:00:00.000Z',
  },
  {
    id: 'addr-2',
    user_id: 'cust-1',
    kind: 'house',
    label: 'Parents',
    house_no: '42',
    street: 'Sector 15 Market Road',
    area: 'Sector 15',
    city: 'Gurugram',
    pincode: '122001',
    gate_approval: 'no_gate',
    is_default: false,
    created_at: '2026-09-10T09:00:00.000Z',
    updated_at: '2026-09-10T09:00:00.000Z',
  },
];

export const DEFAULT_ADDRESS = ADDRESSES[0];

/** Sample societies for the address search. */
export const SOCIETIES: Society[] = [
  {
    id: 'soc-1',
    name: 'Ace City',
    area: 'Greater Noida West',
    city: 'Noida',
    pincode: '201318',
    gate_rules: 'Delivery and help must be approved on the gate app.',
  },
  {
    id: 'soc-2',
    name: 'Gaur City 2',
    area: 'Greater Noida West',
    city: 'Noida',
    pincode: '201318',
    gate_rules: 'Help must carry ID. Entry 7 AM to 8 PM.',
  },
  {
    id: 'soc-3',
    name: 'DLF Phase 3 Tower Block',
    area: 'DLF Phase 3',
    city: 'Gurugram',
    pincode: '122002',
    gate_rules: null,
  },
  {
    id: 'soc-4',
    name: 'Nirvana Country',
    area: 'Sector 50',
    city: 'Gurugram',
    pincode: '122018',
    gate_rules: 'Guard calls the resident before entry.',
  },
  {
    id: 'soc-5',
    name: 'Supertech Capetown',
    area: 'Sector 74',
    city: 'Noida',
    pincode: '201301',
    gate_rules: null,
  },
];

/** Account deletion: nothing is open at first. */
export const RETAINED_NOTICE = t(
  'We delete your profile, addresses and preferences. Payments, invoices and audit logs are kept as the law requires.',
  'हम आपकी प्रोफ़ाइल, पते और पसंद मिटा देंगे। भुगतान, इनवॉइस और ऑडिट लॉग क़ानून के अनुसार रखे जाएँगे।',
);
export const sampleDeletionRequest = (): DeletionRequest => ({
  id: 'del-1',
  status: 'pending',
  created_at: iso(NOW),
  retained_notice: RETAINED_NOTICE,
});

// ---- Booking rules text ------------------------------------------------------

export const GATE_NOTES: Record<GateApproval, Text2> = {
  gate_app: t(
    'You approve the worker in your society gate app. A 4-digit gate code is shared once a worker is assigned.',
    'आप सोसाइटी के गेट ऐप में वर्कर को मंज़ूरी देते हैं। वर्कर तय होने पर 4 अंकों का गेट कोड मिलेगा।',
  ),
  call_me: t(
    'The guard will call you to approve the worker. A 4-digit gate code is shared once a worker is assigned.',
    'गार्ड आपको फ़ोन करके वर्कर की मंज़ूरी लेगा। वर्कर तय होने पर 4 अंकों का गेट कोड मिलेगा।',
  ),
  guard_desk: t(
    'You approve the worker at the guard desk. A 4-digit gate code is shared once a worker is assigned.',
    'आप गार्ड डेस्क पर वर्कर को मंज़ूरी देते हैं। वर्कर तय होने पर 4 अंकों का गेट कोड मिलेगा।',
  ),
  no_gate: t(
    'No gate here. A 4-digit gate code is still shared once a worker is assigned.',
    'यहाँ गेट नहीं है। फिर भी वर्कर तय होने पर 4 अंकों का कोड मिलेगा।',
  ),
};

export const STATUS_LABELS: Partial<Record<BookingStatus, Text2>> = {
  requested: t('Booking received', 'बुकिंग मिल गई'),
  quote_pending: t('Quote requested', 'कोटेशन माँगा गया'),
  quote_received: t('Quote ready', 'कोटेशन तैयार'),
  finding_worker: t('Finding worker', 'वर्कर ढूँढ रहे हैं'),
  unfilled: t('Finding worker', 'वर्कर ढूँढ रहे हैं'),
  assigned: t('Assigned', 'वर्कर तय'),
  substitute_pending: t('Finding substitute', 'दूसरा वर्कर ढूँढ रहे हैं'),
  completed: t('Completed', 'पूरा हुआ'),
  canceled: t('Canceled', 'रद्द'),
};

export function cancelPolicyFor(status: BookingStatus): CancelPolicy | null {
  const reasons = [
    { code: 'plans_changed', label: t('My plans changed', 'मेरा प्लान बदल गया') },
    { code: 'booked_by_mistake', label: t('Booked by mistake', 'गलती से बुक हो गया') },
    { code: 'found_someone_else', label: t('Found someone else', 'कोई और मिल गया') },
    { code: 'worker_late', label: t('Worker is late', 'वर्कर लेट है') },
    { code: 'other', label: t('Something else', 'कुछ और') },
  ];
  const free = {
    free: true,
    fee_paise: 0,
    fee_label: 'free' as const,
    reasons,
    message: t(
      'Free to cancel until a worker is assigned.',
      'वर्कर तय होने तक रद्द करना मुफ़्त है।',
    ),
  };
  switch (status) {
    case 'requested':
    case 'quote_pending':
    case 'quote_received':
    case 'finding_worker':
    case 'unfilled':
      return free;
    case 'substitute_pending':
      return {
        ...free,
        message: t(
          'Free to cancel. The worker called off, so no fee applies.',
          'रद्द करना मुफ़्त है। वर्कर नहीं आ पाया, इसलिए कोई फ़ीस नहीं।',
        ),
      };
    case 'assigned':
      return {
        free: false,
        fee_paise: CANCEL_FEE_PAISE,
        fee_label: '[FEE]',
        reasons,
        message: t(
          'A worker is assigned. Canceling now has a fee, shared with the worker.',
          'वर्कर तय हो चुका है। अभी रद्द करने पर फ़ीस लगेगी, जो वर्कर को मिलेगी।',
        ),
      };
    default:
      return null;
  }
}

// ---- Bookings ----------------------------------------------------------------

const line = (
  id: string,
  name: Text2,
  qty: number,
  unit: BookingPriceLine['unit'],
  unitPaise: number,
): BookingPriceLine => ({
  service_id: id,
  name,
  qty,
  unit,
  unit_price_paise: unitPaise,
  amount_paise: unitPaise * qty,
});

const priceOf = (
  lines: BookingPriceLine[],
  extra: Partial<BookingPrice> = {},
): BookingPrice => {
  const subtotal = lines.reduce((s, l) => s + l.amount_paise, 0);
  return {
    line_items: lines,
    subtotal_paise: subtotal,
    surge: null,
    convenience_fee_paise: CONVENIENCE_FEE_PAISE,
    site_visit_fee_paise: 0,
    site_visit_credit_paise: 0,
    total_paise: subtotal + CONVENIENCE_FEE_PAISE,
    currency: 'INR',
    priced_at: iso(NOW - 3 * HOUR),
    ...extra,
  };
};

type BookingSeed = {
  id: string;
  ref: string;
  mode: Booking['mode'];
  status: BookingStatus;
  category: string;
  title: Text2;
  /** Hours from now the job starts (negative: in the past); null: no slot. */
  startInH: number | null;
  durationH?: number;
  asap?: boolean;
  price: BookingPrice;
  address?: Address;
  worker?: boolean;
  createdAgoH?: number;
  extra?: Partial<Booking>;
};

function makeBooking(s: BookingSeed): Booking {
  const cat = getCategory(s.category)!;
  const addr = s.address ?? DEFAULT_ADDRESS;
  const live = ['requested', 'finding_worker', 'substitute_pending', 'unfilled'];
  const policy = cancelPolicyFor(s.status);
  const created = NOW - (s.createdAgoH ?? 3) * HOUR;
  const start = s.startInH === null ? null : NOW + s.startInH * HOUR;
  const label = STATUS_LABELS[s.status] ?? t(s.status, s.status);
  const base: Booking = {
    id: s.id,
    ref: s.ref,
    mode: s.mode,
    status: s.status,
    status_label: label,
    category: { slug: cat.slug, name: cat.name, icon: cat.icon },
    title: s.title,
    schedule:
      start === null
        ? null
        : {
            asap: !!s.asap,
            start: iso(start),
            end: iso(start + (s.durationH ?? 2) * HOUR),
          },
    total_paise: s.price.total_paise,
    worker: s.worker ? { name: 'Ramesh Kumar', trade: 'electrician' } : null,
    positions: { needed: 1, filled: s.worker ? 1 : 0 },
    created_at: iso(created),
    address: {
      label: addr.label ?? '',
      society_name: addr.society_name ?? null,
      tower: addr.tower ?? null,
      flat_no: addr.flat_no ?? null,
      house_no: addr.house_no ?? null,
      area: addr.area,
      city: addr.city,
      gate_approval: addr.gate_approval,
    },
    price: s.price,
    material_choice: s.mode === 'fixed' ? 'worker_buys_at_cost' : null,
    notes: null,
    preferences: null,
    crew: null,
    crew_progress: null,
    pack: null,
    media: [],
    assignments: s.worker
      ? [
          {
            id: `as-${s.id}`,
            status: 'assigned',
            is_substitute: false,
            worker: { name: 'Ramesh Kumar', trade: 'electrician', rating: 4.8 },
          },
        ]
      : [],
    gate: {
      approval: addr.gate_approval,
      code: s.status === 'assigned' ? GATE_CODE : null,
      code_expires_at:
        s.status === 'assigned' && start !== null
          ? iso(start + 4 * HOUR)
          : null,
      note: GATE_NOTES[addr.gate_approval],
    },
    matching: live.includes(s.status)
      ? {
          status: s.status,
          phase: s.status === 'unfilled' ? 'escalated' : 'searching',
          round: s.status === 'requested' ? 0 : 1,
          offers_out: s.status === 'finding_worker' ? 3 : 0,
          started_at: iso(created),
          escalate_at: iso(created + 10 * 60000),
          ops_still_trying: s.status === 'unfilled',
          auto_cancel_at: s.status === 'unfilled' ? iso(created + HOUR) : null,
          server_now: iso(NOW),
        }
      : null,
    quote: null,
    cancellation: null,
    cancel_policy: policy,
    can: {
      cancel: !!policy,
      reschedule: ['requested', 'finding_worker', 'unfilled', 'quote_received'].includes(
        s.status,
      ),
      retry: s.status === 'unfilled',
      accept_quote: s.status === 'quote_received',
    },
    rework_guarantee: {
      until: s.status === 'completed' ? iso(NOW + 6 * DAY) : null,
      state: s.status === 'completed' ? 'active' : 'n/a',
    },
    timeline: [
      { status: 'requested', at: iso(created), label: STATUS_LABELS.requested! },
      ...(s.status === 'requested'
        ? []
        : [
            {
              status: s.status,
              at: iso(created + 5 * 60000),
              label: label,
            },
          ]),
    ],
    updated_at: iso(created + 5 * 60000),
  };
  return { ...base, ...s.extra };
}

export const summarize = (b: Booking): BookingSummary => ({
  id: b.id,
  ref: b.ref,
  mode: b.mode,
  status: b.status,
  status_label: b.status_label,
  category: b.category,
  title: b.title,
  schedule: b.schedule,
  total_paise: b.total_paise,
  worker: b.worker,
  positions: b.positions,
  created_at: b.created_at,
});

const FAN = line('svc-fan-install', t('Ceiling fan install', 'सीलिंग फ़ैन लगवाना'), 1, 'item', 29900);
const TUBE = line('svc-tube-light', t('Tube light or bulb fitting', 'ट्यूब लाइट या बल्ब लगाना'), 2, 'item', 9900);
const MOP = line('svc-sweeping-mopping', t('Sweeping and mopping', 'झाड़ू-पोछा'), 2, 'hour', 15000);
const TAP = line('svc-tap-repair', t('Tap repair or replacement', 'नल की मरम्मत या बदलना'), 1, 'item', 24900);

/** The booking the Searching screen lands on after a fake match. */
export const NEW_BOOKING_ID = 'bk-new';

export const BOOKINGS: Booking[] = [
  makeBooking({
    id: 'bk-1',
    ref: 'HRT-2041',
    mode: 'fixed',
    status: 'assigned',
    category: 'electrician',
    title: t('Ceiling fan install, 3 items', 'सीलिंग फ़ैन लगवाना, 3 आइटम'),
    startInH: 20,
    price: priceOf([FAN, TUBE]),
    worker: true,
    extra: { notes: 'Fan is in the living room. Ladder is in the balcony.' },
  }),
  makeBooking({
    id: 'bk-2',
    ref: 'HRT-2042',
    mode: 'by_time',
    status: 'finding_worker',
    category: 'house_help',
    title: t('Sweeping and mopping, 2 hours', 'झाड़ू-पोछा, 2 घंटे'),
    startInH: 1,
    asap: true,
    createdAgoH: 0.1,
    price: priceOf([MOP]),
  }),
  makeBooking({
    id: 'bk-3',
    ref: 'HRT-2043',
    mode: 'quote',
    status: 'quote_received',
    category: 'painter',
    title: t('Painting quote', 'पेंटिंग कोटेशन'),
    startInH: null,
    createdAgoH: 26,
    price: priceOf([], {
      subtotal_paise: null,
      total_paise: null,
      site_visit_fee_paise: SITE_VISIT_PAISE,
    }),
    extra: {
      material_choice: 'worker_buys_at_cost',
      can: { cancel: true, reschedule: false, retry: false, accept_quote: true },
      quote: {
        status: 'quoted',
        scope: 'one_room',
        approx_sq_ft: 450,
        needs_putty: true,
        paint_buyer: 'painter_at_cost',
        preferred_visit_days: [istDate(NOW + DAY), istDate(NOW + 2 * DAY)],
        site_visit_at: null,
        site_visit_fee_paise: SITE_VISIT_PAISE,
        site_visit_fee_status: 'due',
        quoted_price_paise: QUOTE_PAISE,
        valid_until: iso(NOW + 7 * DAY),
        earliest_start_date: istDate(NOW + 2 * DAY),
        note: t(
          'Two coats, putty included. We can start any day you pick.',
          'दो कोट, पुट्टी शामिल। आप जो दिन चुनें, हम शुरू कर देंगे।',
        ),
        final_total_preview_paise:
          QUOTE_PAISE + CONVENIENCE_FEE_PAISE - SITE_VISIT_PAISE,
      },
    },
  }),
  makeBooking({
    id: 'bk-4',
    ref: 'HRT-2044',
    mode: 'by_time',
    status: 'unfilled',
    category: 'cook',
    title: t('Home cook, 2 hours', 'होम कुक, 2 घंटे'),
    startInH: 30,
    createdAgoH: 2,
    price: priceOf([
      line('svc-home-cook', t('Home cook', 'होम कुक'), 2, 'hour', 22000),
    ]),
  }),
  makeBooking({
    id: 'bk-5',
    ref: 'HRT-2031',
    mode: 'fixed',
    status: 'completed',
    category: 'plumber',
    title: t('Tap repair or replacement', 'नल की मरम्मत या बदलना'),
    startInH: -72,
    createdAgoH: 80,
    price: priceOf([TAP]),
    worker: true,
    address: ADDRESSES[1],
  }),
  makeBooking({
    id: 'bk-6',
    ref: 'HRT-2028',
    mode: 'by_time',
    status: 'canceled',
    category: 'house_help',
    title: t('Utensils, 1 hour', 'बर्तन, 1 घंटा'),
    startInH: -120,
    createdAgoH: 130,
    price: priceOf([
      line('svc-utensils', t('Utensils', 'बर्तन'), 1, 'hour', 14000),
    ]),
    extra: {
      cancellation: {
        by: 'customer',
        reason_code: 'plans_changed',
        fee_paise: 0,
        fee_status: 'none',
        canceled_at: iso(NOW - 125 * HOUR),
      },
    },
  }),
  makeBooking({
    id: NEW_BOOKING_ID,
    ref: 'HRT-2050',
    mode: 'fixed',
    status: 'assigned',
    category: 'electrician',
    title: t('Ceiling fan install', 'सीलिंग फ़ैन लगवाना'),
    startInH: 3,
    createdAgoH: 0.1,
    price: priceOf([{ ...FAN, qty: 1 }]),
    worker: true,
  }),
];

/** The Upcoming, Regular help and Past lists of the Bookings tab. */
export const bookingsForTab = (tab: 'upcoming' | 'regular' | 'past') => {
  if (tab === 'regular') {
    return [];
  }
  const past = (b: Booking) => ['completed', 'canceled', 'refunded'].includes(b.status);
  return BOOKINGS.filter(b => b.id !== NEW_BOOKING_ID)
    .filter(b => (tab === 'past' ? past(b) : !past(b)))
    .map(summarize);
};

export const getBooking = (id: string): Booking =>
  BOOKINGS.find(b => b.id === id) ?? BOOKINGS[0];

// ---- Draft -------------------------------------------------------------------

/** A sample draft per flow so each booking screen opens with content. */
export const sampleDraft = (mode: Draft['mode'] = 'fixed'): Draft => {
  const base: Draft = {
    mode,
    items: [],
    hours: 1,
    frequency: 'once',
    pickDays: [],
    preferences: {},
    material: null,
    notes: '',
    media: [],
    schedule: null,
  };
  const elec = getCategory('electrician')!;
  const fan = elec.services!.find(s => s.slug === 'fan-install')!;
  const tube = elec.services!.find(s => s.slug === 'tube-light')!;
  switch (mode) {
    case 'by_time': {
      const svc = elec.services!.find(s => s.slug === 'electrician-hourly')!;
      return {
        ...base,
        categorySlug: elec.slug,
        categoryName: elec.name,
        service: { id: svc.id, name: svc.name, min: svc.min_qty, max: svc.max_qty },
        hours: 2,
      };
    }
    case 'pack':
      return { ...base, packSlug: PACKS[0].slug, categoryName: PACKS[0].name };
    default:
      return {
        ...base,
        mode: 'fixed',
        categorySlug: elec.slug,
        categoryName: elec.name,
        items: [
          { service_id: fan.id, qty: 1, name: fan.name, max: fan.max_qty },
          { service_id: tube.id, qty: 2, name: tube.name, max: tube.max_qty },
        ],
      };
  }
};

// ---- Local booking actions (cancel, quote) ------------------------------------

const noActions: Booking['can'] = {
  cancel: false,
  reschedule: false,
  retry: false,
  accept_quote: false,
};

/** The booking after the customer cancels it (UI state only). */
export function canceledCopy(b: Booking, reasonCode: string): Booking {
  const fee = b.cancel_policy?.free === false ? b.cancel_policy.fee_paise : 0;
  const label = STATUS_LABELS.canceled!;
  return {
    ...b,
    status: 'canceled',
    status_label: label,
    matching: null,
    cancel_policy: null,
    can: noActions,
    cancellation: {
      by: 'customer',
      reason_code: reasonCode,
      fee_paise: fee,
      fee_status: fee > 0 ? 'due' : 'none',
      canceled_at: iso(Date.now()),
    },
    timeline: [
      ...b.timeline,
      { status: 'canceled', at: iso(Date.now()), label },
    ],
  };
}

/** The booking after a quote is accepted (a worker search starts) or declined. */
export function quoteAnswered(b: Booking, accepted: boolean): Booking {
  if (!b.quote) {
    return b;
  }
  if (!accepted) {
    return {
      ...canceledCopy(b, 'quote_declined'),
      quote: { ...b.quote, status: 'declined' },
    };
  }
  const label = STATUS_LABELS.finding_worker!;
  return {
    ...b,
    status: 'finding_worker',
    status_label: label,
    can: noActions,
    cancel_policy: cancelPolicyFor('finding_worker'),
    quote: { ...b.quote, status: 'accepted', site_visit_fee_status: 'credited' },
    timeline: [
      ...b.timeline,
      { status: 'finding_worker', at: iso(Date.now()), label },
    ],
  };
}
