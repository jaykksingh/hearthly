import type { Draft } from '@/features/customer/types';
import type { NavigatorScreenParams } from '@react-navigation/native';
export type Role = 'customer' | 'partner' | 'admin';
export type Language = 'en' | 'hi';

// ---- Domain types (shapes of the static dummy data) ----------------------

export type Profile = {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  phone: string | null;
  role: Role;
  preferred_language: Language;
  whatsapp_opt_in?: boolean;
  created_at: string;
  updated_at: string;
};

export type Trade =
  | 'house_help'
  | 'cook'
  | 'electrician'
  | 'plumber'
  | 'carpenter'
  | 'painter'
  | 'mason'
  | 'helper'
  | 'party_helper';

export type PartnerStatus =
  | 'draft'
  | 'under_review'
  | 'approved'
  | 'not_approved';
export type CheckStatus = 'not_started' | 'pending' | 'passed' | 'failed';

export type PartnerProfile = {
  user_id: string;
  trade: Trade | null;
  experience_years: number | null;
  work_area: string | null;
  referral_code: string | null;
  kyc_name: string | null;
  aadhaar_masked: string | null;
  aadhaar_status: CheckStatus;
  selfie_status: CheckStatus;
  police_consent_at: string | null;
  police_status: CheckStatus;
  skill_test_status: CheckStatus;
  upi_id: string | null;
  upi_name: string | null;
  upi_status: CheckStatus;
  status: PartnerStatus;
  review_reason: string | null;
  helper_only: boolean;
  online: boolean;
  submitted_at: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
};

export type GateApproval = 'gate_app' | 'call_me' | 'guard_desk' | 'no_gate';
export type AddressKind = 'flat' | 'house';

export type AddressInput = {
  kind: AddressKind;
  label?: string;
  society_name?: string;
  tower?: string;
  flat_no?: string;
  house_no?: string;
  street?: string;
  area: string;
  city: string;
  pincode: string;
  landmark?: string;
  lat?: number;
  lng?: number;
  gate_approval: GateApproval;
  society_id?: string | null;
};

export type Address = AddressInput & {
  id: string;
  user_id: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
};

// ---- API contract M2 (hearthly-docs/docs/API_CONTRACT_M2_M3.md) ----------

/** Bilingual text; pick the current language and fall back to `en`. */
export type Text2 = { en: string; hi: string };

export type BookingMode =
  | 'fixed'
  | 'by_time'
  | 'crew_day'
  | 'quote'
  | 'pack';
export type ServiceUnit = 'item' | 'hour' | 'day' | 'visit';
export type ServiceMode = 'fixed' | 'by_time' | 'crew_day';

export type Surge = { pct: number; label: Text2 };

export type Service = {
  id: string;
  slug: string;
  name: Text2;
  description: Text2 | null;
  unit: ServiceUnit;
  mode: ServiceMode;
  min_qty: number;
  max_qty: number;
  price: {
    customer_paise: number;
    base_customer_paise: number;
    surge: Surge | null;
  } | null;
};

export type Category = {
  id: string;
  slug: string;
  name: Text2;
  icon: string;
  booking_modes: BookingMode[];
  services?: Service[];
};

export type PackSlot = {
  date: string;
  remaining: number;
  /** M4: explicit sold-out flag (remaining is 0). */
  sold_out?: boolean;
};

export type Pack = {
  id: string;
  slug: string;
  name: Text2;
  description: Text2;
  season_label: Text2;
  starts_at: string;
  ends_at: string;
  price_paise: number;
  mrp_paise: number | null;
  items: { service_id: string; name: Text2; qty: number }[];
  slots: PackSlot[];
  /** M4: highest active surge today, and the price with it applied. */
  surge?: Surge | null;
  price_with_surge_paise?: number;
};

export type QuoteRequest = {
  category_slug: string;
  mode: 'fixed' | 'by_time' | 'crew_day';
  items?: { service_id: string; qty: number }[];
  service_id?: string;
  hours?: number;
  crew?: { skilled: number; helpers: number; days: number };
  at?: string;
};

export type Quote = {
  line_items: {
    service_id: string;
    name: Text2;
    qty: number;
    unit: ServiceUnit;
    unit_price_paise: number;
    amount_paise: number;
  }[];
  subtotal_paise: number;
  surge: Surge | null;
  convenience_fee_paise: number;
  total_paise: number;
  material: 'at_cost_customer_approved';
  currency: 'INR';
  priced_at: string;
};

export type HomeData = {
  default_address: Address | null;
  categories: { slug: string; name: Text2; icon: string }[];
  festival: { label: Text2; ends_at: string; pack_count: number } | null;
  regular_help: null;
};

// ---- API contract M3 -------------------------------------------------------

export type Society = {
  id: string;
  name: string;
  area: string;
  city: string;
  pincode: string;
  gate_rules: string | null;
};

export type AccountRequestStatus =
  | 'pending'
  | 'processing'
  | 'done'
  | 'cancelled';

export type DeletionRequest = {
  id: string;
  status: AccountRequestStatus;
  created_at: string;
  retained_notice?: Text2;
};

export type BadgeKey = 'phone' | 'aadhaar' | 'photo' | 'police' | 'skill' | 'upi';
export type DocType =
  | 'aadhaar'
  | 'police_verification'
  | 'selfie'
  | 'skill_certificate';
export type DocStatus =
  | 'valid'
  | 'expiring'
  | 'expired'
  | 'pending'
  | 'missing';

export type PartnerDocument = {
  type: DocType;
  status: DocStatus;
  expires_at: string | null;
};

export type PartnerProfileView = {
  partner: PartnerProfile;
  full_name: string | null;
  phone: string | null;
  tier: 'helper' | 'trade';
  badges: { key: BadgeKey; status: CheckStatus }[];
  documents: PartnerDocument[];
};

// ---- Navigation param lists ----------------------------------------------

export type AuthStackParamList = {
  Welcome: undefined;
  Phone: undefined;
  Otp: {
    digits: string;
    whatsappOptIn: boolean;
    resendAfterS: number;
  };
  PartnerLanguage: undefined;
  PartnerPhoneOtp: undefined;
};

export type CustomerOnboardingParamList = {
  Name: undefined;
  Address: { fullName: string; email: string; referralCode?: string };
};

export type PartnerOnboardingParamList = {
  Trade: undefined;
  Identity: undefined;
  Upi: undefined;
};

export type CustomerTabsParamList = {
  Home: undefined;
  Bookings: undefined;
  Help: undefined;
  Account: undefined;
};

export type CustomerStackParamList = {
  Tabs: NavigatorScreenParams<CustomerTabsParamList> | undefined;
  Category: { slug: string; address?: Address };
  Packs: undefined;
  /**
   * `pick` turns the list into a chooser that returns the chosen address to
   * Review through params; `saved` carries an add or edit back from the form.
   */
  Addresses:
    | { pick?: boolean; selectedId?: string; saved?: Address }
    | undefined;
  AddressForm: { id?: string; address?: Address };
  DeleteAccount: undefined;
  // M4 booking flows
  // The booking being built travels in route params, never context:
  // rate card -> JobSummary -> PickTime -> Review -> Searching / NoWorker.
  JobSummary: { draft?: Draft; address?: Address } | undefined;
  BookCook: { categorySlug: string; address?: Address };
  PickTime:
    | { rescheduleId?: string; date?: string; draft?: Draft; address?: Address }
    | undefined;
  Review: { draft?: Draft; address?: Address } | undefined;
  Searching: {
    id: string;
    justBooked?: boolean;
    draft?: Draft;
    address?: Address;
    /** How many times the customer retried from NoWorker. */
    attempt?: number;
  };
  NoWorker: { id: string; draft?: Draft; address?: Address; attempt?: number };
  BookingDetail: { id: string; justBooked?: boolean };
  QuoteRequest: { categorySlug: string };
  Crew: { categorySlug: string };
  PackDetail: { slug: string };
  // Support, notifications and regular help
  ReportProblem: { bookingId?: string } | undefined;
  Notifications: undefined;
  NotificationSettings: undefined;
  Tickets: undefined;
  TicketDetail: { id: string };
  FaqTopic: { topicId: string };
  RegularHelp: { id: string; notice?: string };
  RegularAction: {
    id: string;
    kind: 'skip' | 'pause' | 'time' | 'worker' | 'end';
  };
  Mandate: { id: string };
  // Customer during and after the job
  JobTrack: { id: string };
  JobSubstitute: { id: string; state?: 'searching' | 'arranged' | 'skipped' };
  JobPay: { id: string };
  JobPaySuccess: { id: string; tip_paise?: number };
  JobRate: { id: string };
};

export type PartnerStackParamList = {
  Tabs: NavigatorScreenParams<PartnerTabsParamList> | undefined;
  EditDetails: undefined;
  // M4 partner job flows
  Offer: { offerId: string };
  JobDetail: { assignmentId: string };
  CallOff: { assignmentId: string };
  Availability: undefined;
  // Partner earnings, support and growth
  Payouts: undefined;
  Ratings: undefined;
  Notifications: undefined;
  RegularClients: undefined;
  Training: undefined;
  Referral: undefined;
  // M5 job execution, safety and rating
  OnTheWay: { assignmentId: string };
  StartCode: { assignmentId: string };
  JobInProgress: {
    assignmentId: string;
    /** ms since epoch the job started (set by the start code screen). */
    startedAt?: number;
    /** A bill just sent from the material bill screen. */
    sentBill?: {
      id: string;
      lines: { name: string; amount_paise: number }[];
      receipt_uri: string;
      sent_at: number;
    };
  };
  MaterialBill: { assignmentId: string };
  JobDone: { assignmentId: string; materialPaise?: number };
  RateCustomer: { assignmentId: string; stars?: number };
  Sos: { assignmentId?: string } | undefined;
};

export type PartnerTabsParamList = {
  Home: undefined;
  Jobs: undefined;
  Earnings: undefined;
  Profile: undefined;
};

export * from './booking';
