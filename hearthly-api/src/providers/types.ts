/**
 * External provider adapters (API_CONTRACT_M1.md "Conventions"). Vendors are not chosen
 * yet (hearthly-docs VENDORS.md), so only the deterministic stubs exist. Feature code
 * depends on these interfaces, never on a vendor SDK.
 */

export interface SmsProvider {
  send(to: string, message: string): Promise<void>;
}

/** Transactional email (staff invites): SMTP (Mailpit locally, a vendor in production). */
export interface EmailProvider {
  /**
   * False when no email can actually reach anyone (no SMTP_URL): features that depend on
   * the email (invite links) must refuse rather than pretend it was sent.
   */
  readonly deliverable: boolean;
  send(message: { to: string; subject: string; text: string }): Promise<void>;
}

export interface DigiLockerStart {
  redirect_url: string;
  state: string;
}

export interface DigiLockerResult {
  /** Name on the Aadhaar record. */
  name: string;
  /** Only the last 4 digits are ever returned; the full number is never stored (API-AUTH-06). */
  aadhaar_last4: string;
  reference: string;
}

export class ProviderError extends Error {
  constructor(
    readonly provider: string,
    readonly reason: string,
    message: string,
  ) {
    super(message);
    this.name = 'ProviderError';
  }
}

export interface DigiLockerProvider {
  start(userId: string): Promise<DigiLockerStart>;
  /** Throws ProviderError(reason 'kyc_failed') when the eKYC does not complete. */
  complete(input: {
    state: string;
    code: string;
    profileName: string | null;
  }): Promise<DigiLockerResult>;
}

export interface FaceMatchProvider {
  compare(input: { selfiePath: string; userId: string }): Promise<'matched' | 'not_matched'>;
}

export interface UpiProvider {
  /** Account holder name registered for the UPI ID (the format is validated by the caller). */
  resolveName(input: { upiId: string; kycName: string }): Promise<{ name: string }>;
}

export interface Providers {
  mode: 'stub' | 'live';
  sms: SmsProvider;
  email: EmailProvider;
  digilocker: DigiLockerProvider;
  faceMatch: FaceMatchProvider;
  upi: UpiProvider;
}
