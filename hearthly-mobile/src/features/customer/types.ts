// Types for the customer area. The domain shapes live in '@/types' (API
// contract M1 to M4); they are re-exported here so customer code has one
// import, and the shapes only the static UI needs are defined below.
import type {
  BookingMode,
  CookPreferences,
  Frequency,
  MaterialChoice,
  QuoteScope,
  Schedule,
  Text2,
} from '@/types';
import type { MediaItem } from '@/services/bookingMedia';

export type {
  Address,
  AddressInput,
  AddressKind,
  Booking,
  BookingMode,
  BookingPreview,
  BookingPrice,
  BookingPriceLine,
  BookingStatus,
  BookingSummary,
  BookingTab,
  CancelPolicy,
  Category,
  CookPreferences,
  CreateBooking,
  CustomerQuote,
  DeletionRequest,
  Frequency,
  GateApproval,
  HomeData,
  MaterialChoice,
  Pack,
  PackSlot,
  Quote,
  QuoteRequest,
  QuoteScope,
  Schedule,
  Service,
  Slot,
  SlotDay,
  SlotPeriod,
  SlotsQuery,
  SlotsResponse,
  Society,
  Surge,
  Text2,
} from '@/types';

/** The booking being built; each screen seeds its own copy from `sampleDraft`. */
export type Draft = {
  mode: BookingMode;
  categorySlug?: string;
  categoryName?: Text2;
  /** fixed: chosen tasks. */
  items: { service_id: string; qty: number; name: Text2; max: number }[];
  /** by_time: the service and its hours. */
  service?: { id: string; name: Text2; min: number; max: number };
  hours: number;
  frequency: Frequency;
  pickDays: number[];
  preferences: CookPreferences;
  crew?: { skilled: number; helpers: number; days: number };
  packSlug?: string;
  quote?: {
    scope: QuoteScope;
    description?: string;
    approxSqFt?: number;
    needsPutty: boolean;
    /** Painter category only. */
    paintBuyer?: 'customer' | 'painter_at_cost';
    days: string[];
  };
  material: MaterialChoice | null;
  notes: string;
  media: MediaItem[];
  schedule: Schedule | null;
};

/** The signed-in customer shown on Account (static sample). */
export type CustomerProfile = {
  name: string;
  phone: string;
  email: string | null;
  whatsappOptIn: boolean;
};
