/**
 * One error shape for every failure (PLT-FND-05):
 * `{ "error": { "code": "STABLE_CODE", "message": "human text", "details"?: {...} } }`.
 * Codes come from API_CONTRACT_M1.md; keep them stable, clients switch on them.
 */
export const ErrorCode = {
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  MFA_REQUIRED: 'MFA_REQUIRED',
  NOT_FOUND: 'NOT_FOUND',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  INTERNAL_SERVER_ERROR: 'INTERNAL_SERVER_ERROR',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  ACCOUNT_LOCKED: 'ACCOUNT_LOCKED',
  NOT_ADMIN: 'NOT_ADMIN',
  MFA_INVALID_CODE: 'MFA_INVALID_CODE',
  MFA_LOCKED: 'MFA_LOCKED',
  MFA_RATE_LIMITED: 'MFA_RATE_LIMITED',
  MFA_NOT_ENROLLED: 'MFA_NOT_ENROLLED',
  MFA_ALREADY_ENROLLED: 'MFA_ALREADY_ENROLLED',
  MFA_ENROLMENT_IN_PROGRESS: 'MFA_ENROLMENT_IN_PROGRESS',
  MFA_CODE_USED: 'MFA_CODE_USED',
  MFA_UNAVAILABLE: 'MFA_UNAVAILABLE',
  AUTH_UNAVAILABLE: 'AUTH_UNAVAILABLE',
  CANNOT_RESET_OWN_MFA: 'CANNOT_RESET_OWN_MFA',
  RATE_LIMITED: 'RATE_LIMITED',
  // Mobile phone sign-in (API-AUTH-01/02)
  INVALID_PHONE: 'INVALID_PHONE',
  OTP_RESEND_TOO_SOON: 'OTP_RESEND_TOO_SOON',
  OTP_LOCKED: 'OTP_LOCKED',
  OTP_INVALID: 'OTP_INVALID',
  OTP_EXPIRED: 'OTP_EXPIRED',
  OTP_SEND_FAILED: 'OTP_SEND_FAILED',
  // Staff and roles (ADM-STF)
  CANNOT_CHANGE_OWN_ROLE: 'CANNOT_CHANGE_OWN_ROLE',
  ALREADY_STAFF: 'ALREADY_STAFF',
  EMAIL_IN_USE: 'EMAIL_IN_USE',
  INVITE_PENDING: 'INVITE_PENDING',
  INVITE_INVALID: 'INVITE_INVALID',
  INVITES_UNAVAILABLE: 'INVITES_UNAVAILABLE',
  INVITE_SEND_FAILED: 'INVITE_SEND_FAILED',
  CONFIG_ERROR: 'CONFIG_ERROR',
  // Partner onboarding and verification (API-AUTH-05/06/07, ADM-VER)
  KYC_FAILED: 'KYC_FAILED',
  AADHAAR_REQUIRED: 'AADHAAR_REQUIRED',
  UPI_INVALID: 'UPI_INVALID',
  UPI_NAME_MISMATCH: 'UPI_NAME_MISMATCH',
  ONBOARDING_INCOMPLETE: 'ONBOARDING_INCOMPLETE',
  PARTNER_NOT_EDITABLE: 'PARTNER_NOT_EDITABLE',
  PARTNER_NOT_APPROVED: 'PARTNER_NOT_APPROVED',
  APPROVAL_BLOCKED: 'APPROVAL_BLOCKED',
  NOT_UNDER_REVIEW: 'NOT_UNDER_REVIEW',
  SMS_SEND_FAILED: 'SMS_SEND_FAILED',
} as const;

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

export interface ErrorBody {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'AppError';
  }

  toBody(): ErrorBody {
    return this.details === undefined
      ? { code: this.code, message: this.message }
      : { code: this.code, message: this.message, details: this.details };
  }
}

export const errors = {
  validation: (details?: Record<string, unknown>, message = 'The request is not valid.') =>
    new AppError(400, ErrorCode.VALIDATION_FAILED, message, details),
  unauthorized: (message = 'Sign in to continue.') =>
    new AppError(401, ErrorCode.UNAUTHORIZED, message),
  forbidden: (message = 'You do not have access to this.') =>
    new AppError(403, ErrorCode.FORBIDDEN, message),
  mfaRequired: () =>
    new AppError(403, ErrorCode.MFA_REQUIRED, 'Enter your two-step code to continue.'),
  notFound: (message = 'Not found.') => new AppError(404, ErrorCode.NOT_FOUND, message),
  /** Supabase Auth could not be reached or failed: nothing was checked or counted. */
  authUnavailable: (message = 'Sign-in is unavailable right now. Try again in a minute.') =>
    new AppError(503, ErrorCode.AUTH_UNAVAILABLE, message),
  rateLimited: (
    retryAfterS: number,
    message = 'Too many attempts. Try again in a few minutes.',
    details: Record<string, unknown> = {},
  ) =>
    new AppError(429, ErrorCode.RATE_LIMITED, message, {
      ...details,
      retry_after_s: retryAfterS,
    }),
};
