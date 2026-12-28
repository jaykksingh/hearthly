import { DEMO_NOW } from "@/lib/demo-user";
import type { StaffMember } from "./types";

const D = 24 * 3_600_000;
const iso = (offsetMs: number) => new Date(DEMO_NOW + offsetMs).toISOString();

/** The signed-in person in this static demo (cannot edit or reset themselves). */
export const SELF_ID = "u-anil";

const REQUIRED_BY = "2026-11-20";

const base: [
  string,
  string,
  string,
  StaffMember["staff_role"],
  boolean,
  number,
][] = [
  ["u-anil", "Anil Mehra", "anil@hearthly.local", "super_admin", true, 0.1],
  ["u-priyanka", "Priyanka Rao", "priyanka@hearthly.local", "ops", true, 0.15],
  ["u-deepak", "Deepak Joshi", "deepak@hearthly.local", "ops", true, 5],
  [
    "u-meena",
    "Meena Tiwari",
    "meena@hearthly.local",
    "verification",
    true,
    0.05,
  ],
  ["u-farhan", "Farhan Ali", "farhan@hearthly.local", "finance", true, 9],
  ["u-kiran", "Kiran Soni", "kiran@hearthly.local", "ops", false, 24],
  ["u-sunita", "Sunita Das", "sunita@hearthly.local", "support", false, 3],
];

export const initialStaff = (): StaffMember[] =>
  base.map(([user_id, full_name, email, staff_role, mfa_enrolled, ago], i) => ({
    user_id,
    full_name,
    email,
    staff_role,
    mfa_enrolled,
    created_at: iso(-(i + 3) * 30 * D),
    last_sign_in_at: iso(-ago * D),
    mfa_required_by: mfa_enrolled ? null : REQUIRED_BY,
  }));
