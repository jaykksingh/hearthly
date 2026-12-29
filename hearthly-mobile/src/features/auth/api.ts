import { apiRequest } from '@/services/api';
import { toE164 } from '@/shared/format';
import type {
  Address,
  AddressInput,
  Language,
  PartnerProfile,
  Profile,
} from '@/types';
import { authedRequest, type SignedIn } from './session';

/** POST /auth/otp/verify (API_CONTRACT_M1). */
export type OtpVerified = SignedIn & {
  is_new_user: boolean;
  next_step:
    | 'customer_onboarding'
    | 'home'
    | 'partner_onboarding'
    | 'partner_review';
};

/** Sends a code to a 10-digit Indian mobile (CUS-AUTH-02). */
export function requestOtp(
  digits: string,
  opts: {
    whatsappOptIn: boolean;
    language?: Language;
    /** Which side of the app is asking (default customer). */
    role?: 'customer' | 'partner';
    referralCode?: string;
  },
) {
  return apiRequest<{ resend_after_s: number }>('/auth/otp', {
    method: 'POST',
    body: {
      phone: toE164(digits),
      whatsapp_opt_in: opts.whatsappOptIn,
      ...(opts.role ? { role: opts.role } : {}),
      ...(opts.referralCode ? { referral_code: opts.referralCode } : {}),
      // Applied only when the number is new (the account's language).
      ...(opts.language ? { preferred_language: opts.language } : {}),
    },
  });
}

/** Checks the code; returns the session (CUS-AUTH-03). */
export function verifyOtp(digits: string, code: string) {
  return apiRequest<OtpVerified>('/auth/otp/verify', {
    method: 'POST',
    body: { phone: toE164(digits), code },
  });
}

/** GET /auth/me: the signed-in person's profile (and application, for partners). */
export function fetchMe() {
  return authedRequest<{
    id: string;
    phone: string | null;
    email: string | null;
    profile: Profile;
    partner?: PartnerProfile;
  }>('/auth/me');
}

export type OnboardingInput = {
  full_name: string;
  email: string | null;
  referral_code: string | null;
  address: AddressInput;
};

/** Name, email and home address in one call (CUS-AUTH-04/05). */
export function saveOnboarding(input: OnboardingInput) {
  return authedRequest<{ profile: Profile; address: Address }>(
    '/onboarding/customer',
    { method: 'POST', body: input },
  );
}
