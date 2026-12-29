import { isApiError } from '@/services/api';
import { authedRequest, setPartner } from '@/features/auth/session';
import { resetAfterSignIn } from '@/navigation/flow';
import type { PartnerProfile, Trade } from '@/types';

/*
 * The worker's own application (API_CONTRACT_M1 "Partner onboarding and KYC").
 * Every call returns the whole application, which is kept with the session, so
 * screens read it with usePartner().
 */
async function save(
  method: 'GET' | 'POST' | 'PUT',
  path: string,
  body?: unknown,
): Promise<PartnerProfile> {
  const partner = await authedRequest<PartnerProfile>(`/partner${path}`, {
    method,
    body,
  });
  await setPartner(partner);
  return partner;
}

export const refreshPartner = () => save('GET', '/me');

export const saveTrade = (input: {
  trade: Trade;
  experience_years: number;
  work_area: string;
}) => save('PUT', '/onboarding/trade', input);

export const startAadhaar = () =>
  authedRequest<{ redirect_url: string; state: string }>(
    '/partner/kyc/aadhaar/start',
    { method: 'POST' },
  );

export const completeAadhaar = (state: string, code: string) =>
  save('POST', '/kyc/aadhaar/complete', { state, code });

/** Uploads the photo, then runs the match with the Aadhaar photo. */
export async function checkSelfie(uri: string): Promise<PartnerProfile> {
  const form = new FormData();
  // React Native reads the file from its uri.
  form.append('photo', {
    uri,
    type: 'image/jpeg',
    name: 'selfie.jpg',
  } as never);
  const { path } = await authedRequest<{ path: string }>(
    '/partner/kyc/selfie/photo',
    // A photo takes longer than a small request on a weak signal.
    { method: 'POST', body: form, timeoutMs: 60_000 },
  );
  return save('POST', '/kyc/selfie', { path });
}

export const givePoliceConsent = () =>
  save('POST', '/kyc/police-consent', { consent: true });

export const saveUpi = (upiId: string) =>
  save('PUT', '/upi', { upi_id: upiId });

export const submitApplication = () => save('POST', '/onboarding/submit');

export const setOnline = (online: boolean) =>
  save('POST', '/online', { online });

/**
 * The application was already sent (another phone, or a lost answer): opens the
 * screen for its current state. False for any other error.
 */
export async function openIfAlreadySent(e: unknown): Promise<boolean> {
  if (!isApiError(e) || e.code !== 'PARTNER_NOT_EDITABLE') {
    return false;
  }
  try {
    const p = await refreshPartner();
    resetAfterSignIn(
      p.status === 'approved' ? 'home' : 'partner_review',
      'partner',
    );
    return true;
  } catch {
    return false;
  }
}
