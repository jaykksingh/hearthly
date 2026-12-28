# Vendor and account onboarding checklist

These are the business sign-ups Hearthly depends on. Approvals take days to weeks, so start them before the code that needs them. Each one is tracked as a `PLT-VND-*` issue under the **PLT-VND** epic (milestone M0).

Until a vendor is live, the API runs it through a stub adapter (`PROVIDER_MODE=stub`, see [API_CONTRACT_M1.md](API_CONTRACT_M1.md)). Going live means three things:

1. Credentials are in the secret store, never in git.
2. The adapter in `hearthly-api/src/providers/` is switched to the real implementation.
3. The staging flow has been tested end to end.

## Status

| ID | What | Blocks | Options | Lead time | Owner | Status | Decision / notes |
|---|---|---|---|---|---|---|---|
| PLT-VND-01 | SMS + WhatsApp, TRAI DLT registration | Real OTP (CUS-AUTH, PAR-ONB), all SMS (API-NTF-03) | MSG91, Gupshup, Kaleyra, Twilio | 1–3 weeks | Jay | Not started | |
| PLT-VND-02 | DigiLocker / API Setu (Aadhaar eKYC) | PAR-KYC-01, API-AUTH-06 | DigiLocker direct, Digio, Signzy, IDfy, HyperVerge | 2–6 weeks | Jay | Not started | |
| PLT-VND-03 | Payment gateway: UPI collect, AutoPay, payouts, VPA validation | API-AUTH-07, M6 payments, payouts | Razorpay, Cashfree, PayU | 1–3 weeks | Jay | Not started | [FEE] and [COMMISSION %] are still open |
| PLT-VND-04 | Apple Developer + Google Play Console | Store builds, TestFlight, APNs key (PLT-INF-10) | Organisation (needs D-U-N-S) or individual | 1–2 weeks | Jay | Not started | |
| PLT-VND-05 | Police verification | ADM-VER approval rule, PAR-KYC-05 | AuthBridge, IDfy, OnGrid, SpringVerify | 1–3 weeks | Jay | Not started | |
| PLT-VND-06 | Maps, geocoding, live location | Address entry, dispatch distance, live tracking (M4/M5) | Google Maps Platform, Ola Maps, Mappls | Days | Jay | Not started | |
| PLT-VND-07 | Face match + liveness | PAR-KYC-02 selfie match | HyperVerge, IDfy, AWS Rekognition, or the KYC aggregator | 1–2 weeks | Jay | Not started | |
| PLT-VND-08 | Privacy policy, terms, DPDP, GST | Store listings, DLT, launch | Lawyer or template plus review | 1–4 weeks | Jay | Not started | |

## Details per vendor

### SMS and DLT (PLT-VND-01)
- **DLT registration.** In India, every commercial SMS needs a DLT-registered entity, sender ID (header) and template. Register the Principal Entity on one operator's DLT portal (Jio, Airtel, Vi or BSNL); the registration is shared across all operators.
- **Templates:**
  - OTP (English and Hindi)
  - Booking confirmed
  - Worker assigned / on the way
  - KYC rejected with reason
  - Document requested
  - Payout sent
- **Connecting to Supabase Auth.** Supabase supports Twilio, MessageBird, Textlocal and Vonage natively. Other providers (e.g. MSG91) go through the Auth **Send SMS hook**.
- **WhatsApp** needs a Business API account through the same provider, with its own template approval.

### Aadhaar eKYC (PLT-VND-02)
- Store **only** the last 4 digits and a verification reference. The full Aadhaar number is never stored or logged.
- An aggregator is usually faster to get approved than DigiLocker direct, and often also covers face match (VND-07) and police verification (VND-05).

### Payments (PLT-VND-03)
- Needed: UPI collect, UPI AutoPay (for regular help plans), payouts to partner UPI IDs, VPA validation (name lookup for API-AUTH-07), webhooks, and the settlement cycle.
- Business KYC needs PAN, GST, a current bank account and company documents.

### App stores (PLT-VND-04)
- An Apple **organisation** account needs a D-U-N-S number, which can take up to 2 weeks. An individual account is faster, but the listing shows a person's name.
- Reserve the bundle IDs used by the build variants (PLT-INF-09), e.g. `com.hearthly.app` and `com.hearthly.app.staging`.

### Legal (PLT-VND-08)
- Privacy policy and terms URLs are required by both app stores and by DLT registration.
- The DPDP Act requires consent records, retention periods and a named grievance officer (see the PRD open questions).

## Credentials register

Never record secrets here. Record only *where* each credential lives.

| Vendor | Environment | Credential | Stored in |
|---|---|---|---|
| | | | |
