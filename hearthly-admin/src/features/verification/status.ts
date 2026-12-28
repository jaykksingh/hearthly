import { formatDate, maskAadhaar } from "@/lib/format";
import type {
  CheckStatus,
  QueueStatus,
  Trade,
  VerificationDetail,
} from "./types";
import type { Tone } from "@/components/ui/Pill";

/** QueueStatus -> pill (ADM-VER-01). */
export const queueStatusPill: Record<
  QueueStatus,
  { label: string; tone: Tone }
> = {
  new: { label: "New", tone: "neutral" },
  police_pending: { label: "Police pending", tone: "warning" },
  name_mismatch: { label: "Name mismatch", tone: "danger" },
  skill_test_due: { label: "Skill test due", tone: "warning" },
  ready_to_approve: { label: "Ready to approve", tone: "success" },
};

export const queueStatusOptions: { value: QueueStatus | ""; label: string }[] =
  [
    { value: "", label: "All" },
    ...(Object.keys(queueStatusPill) as QueueStatus[]).map((value) => ({
      value,
      label: queueStatusPill[value].label,
    })),
  ];

/** CheckStatus -> pill (ADM-VER-02). */
export const checkStatusPill: Record<
  CheckStatus,
  { label: string; tone: Tone }
> = {
  passed: { label: "Passed", tone: "success" },
  pending: { label: "Pending", tone: "warning" },
  failed: { label: "Failed", tone: "danger" },
  not_started: { label: "Not started", tone: "neutral" },
};

export const tradeLabel: Record<Trade, string> = {
  house_help: "House help",
  cook: "Cook",
  electrician: "Electrician",
  plumber: "Plumber",
  carpenter: "Carpenter",
  painter: "Painter",
  mason: "Mason",
  helper: "Helper",
  party_helper: "Party helper",
};

/**
 * Client-side copy of the contract's derivation (rules 1-4), used to keep the
 * queue pill right while a manual check update is in flight. The API is the
 * source of truth and the list is refetched afterwards.
 */
export function deriveQueueStatus(c: {
  upi_status: CheckStatus;
  police_status: CheckStatus;
  skill_test_status: CheckStatus;
}): QueueStatus {
  if (c.upi_status === "failed") return "name_mismatch";
  if (c.police_status !== "passed") return "police_pending";
  if (c.skill_test_status !== "passed") return "skill_test_due";
  return "ready_to_approve";
}

export interface CheckRow {
  key: keyof VerificationDetail["checks"];
  label: string;
  result: string;
  status: CheckStatus;
  /** Manually updatable until providers are integrated. */
  editable?: "police" | "skill_test";
}

/** The six checks of ADM-VER-02. */
export function buildCheckRows(d: VerificationDetail): CheckRow[] {
  const { partner: p, checks: c } = d;
  return [
    {
      key: "phone_otp",
      label: "Phone OTP",
      result:
        c.phone_otp === "passed" ? "Mobile confirmed" : "Mobile not confirmed",
      status: c.phone_otp,
    },
    {
      key: "aadhaar_ekyc",
      label: "Aadhaar eKYC (DigiLocker)",
      result:
        c.aadhaar_ekyc === "passed"
          ? `${p.kyc_name ?? "Name on file"} · ${maskAadhaar(p.aadhaar_masked)} · full number not stored`
          : "Not completed",
      status: c.aadhaar_ekyc,
    },
    {
      key: "photo_match",
      label: "Photo match",
      result:
        c.photo_match === "passed"
          ? "Selfie matches the ID photo"
          : c.photo_match === "failed"
            ? "Selfie does not match; worker must retake"
            : "Waiting for selfie",
      status: c.photo_match,
    },
    {
      key: "upi_name",
      label: "UPI ID name check",
      result: p.upi_name
        ? `Bank name "${p.upi_name}" ${c.upi_name === "passed" ? "matches" : "does not match"} KYC`
        : "No UPI ID yet",
      status: c.upi_name,
    },
    {
      key: "police",
      label: "Police verification",
      result: p.police_consent_at
        ? `Submitted ${formatDate(p.police_consent_at)}`
        : "Consent not given yet",
      status: c.police,
      editable: "police",
    },
    {
      key: "skill_test",
      label: `Skill test · ${tradeLabel[p.trade].toLowerCase()}`,
      result:
        c.skill_test === "passed"
          ? "Passed"
          : "Until the test the worker takes helper jobs only",
      status: c.skill_test,
      editable: "skill_test",
    },
  ];
}
