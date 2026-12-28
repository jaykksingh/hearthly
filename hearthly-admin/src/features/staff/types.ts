/** Shapes for this area. Invites come from hearthly-api (see lib/api/types.ts). */
import type { StaffRole } from "@/types";

export type { StaffInvite } from "@/lib/api/types";

export interface TwoStepPolicy {
  /** YYYY-MM-DD; null when two-step is not yet required. */
  required_by: string | null;
}

export interface StaffMember {
  user_id: string;
  full_name: string;
  email: string;
  staff_role: StaffRole;
  mfa_enrolled: boolean;
  created_at: string;
  last_sign_in_at: string | null;
  /** YYYY-MM-DD two-step is required by, when not enrolled. */
  mfa_required_by: string | null;
}
