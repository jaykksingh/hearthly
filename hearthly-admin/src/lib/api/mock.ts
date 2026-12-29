/**
 * In-memory stand-in for hearthly-api, enabled with NEXT_PUBLIC_API_MOCK=1.
 * For demos when hearthly-api is not running. It runs on the server, behind the same
 * /bff route and session cookies as the real API, so the sign-in flow, reloads and
 * route guards behave exactly as they do against the API.
 *
 * Demo hooks:
 * - sign-in: password "wrong" -> INVALID_CREDENTIALS (the fifth locks); email containing
 *   "locked" -> ACCOUNT_LOCKED; "customer" -> NOT_ADMIN; "new" -> first sign-in
 *   (authenticator enrolment); "removed" -> signs in, then GET /admin/me answers 403 as
 *   if the staff role had been deleted; anything else succeeds.
 * - Two-step code 123456 is accepted; five wrong codes lock it.
 * - Sign-out ends every session of that email; other open consoles hear it on the session
 *   event stream (mockSessionEvents) within a second.
 * - reject with a reason containing "fail" -> 500, to see the error banner.
 * - Staff invites: mock mode sends no email and never logs the link; signed in as a super
 *   admin, open /bff/admin/mock/outbox to read the invite emails. An email containing
 *   "taken" answers EMAIL_IN_USE.
 * - The two-step deadline is kept (in memory) like the API keeps it.
 * - Role changes, invites and revokes are written to the mock audit log.
 * - NEXT_PUBLIC_API_MOCK_ROLE picks the staff role (default super_admin).
 */
import { accessFor } from "@/lib/access";
import {
  decodeToken,
  SESSION_MAX_AGE_S,
  SESSION_MAX_HOURS,
} from "@/lib/auth/session";
import { ApiError } from "./http";
import type {
  AdminMe,
  AdminArea,
  AuditLogItem,
  CheckStatus,
  StaffInvite,
  Paged,
  PartnerProfile,
  QueueStatus,
  StaffMember,
  StaffRole,
  Trade,
  VerificationChecks,
  VerificationDetail,
  VerificationListItem,
} from "./types";

export const MOCK_ROLE = (process.env.NEXT_PUBLIC_API_MOCK_ROLE ||
  "super_admin") as StaffRole;

const landingFor = (r: StaffRole) =>
  r === "verification"
    ? "/verification"
    : r === "finance"
      ? "/payments"
      : "/dashboard";

interface Row {
  id: string;
  name: string;
  phone: string;
  trade: Trade;
  years: number;
  area: string;
  hoursAgo: number;
  upi: CheckStatus;
  police: CheckStatus;
  skill: CheckStatus;
  kycName: string;
  upiName: string;
}

const H = 1;
const D = 24;
const seed: Row[] = [
  ["Suresh Yadav", "mason", 11, 14 * D, "failed", "pending", "pending"],
  ["Pooja Kumari", "cook", 6, 13 * D, "passed", "passed", "passed"],
  ["Mohd. Arif", "carpenter", 8, 12 * D, "passed", "passed", "pending"],
  ["Babli Devi", "house_help", 4, 11 * D, "passed", "pending", "not_started"],
  ["Rakesh Paswan", "helper", 2, 10 * D, "failed", "pending", "not_started"],
  ["Sunil Sharma", "electrician", 9, 9 * D, "passed", "pending", "pending"],
  ["Geeta", "cook", 3, 5 * H, "not_started", "not_started", "not_started"],
  [
    "Imran Khan",
    "plumber",
    7,
    3 * H,
    "not_started",
    "not_started",
    "not_started",
  ],
  [
    "Dinesh Kumar",
    "painter",
    5,
    1 * H,
    "not_started",
    "not_started",
    "not_started",
  ],
].map(([name, trade, years, hoursAgo, upi, police, skill], i) => ({
  id: `00000000-0000-4000-8000-00000000000${i + 1}`,
  name: name as string,
  phone: `+91981234${String(5000 + i * 111).slice(-4)}`,
  trade: trade as Trade,
  years: years as number,
  area: "Whitefield, Bengaluru",
  hoursAgo: hoursAgo as number,
  upi: upi as CheckStatus,
  police: police as CheckStatus,
  skill: skill as CheckStatus,
  kycName: (name as string).toUpperCase(),
  upiName: i === 0 || i === 4 ? "SURESH Y" : (name as string).toUpperCase(),
}));

interface MockPartner extends Row {
  status: "under_review" | "approved" | "not_approved";
  helperOnly: boolean;
}

let store: MockPartner[] = seed.map((r) => ({
  ...r,
  status: "under_review",
  helperOnly: false,
}));

/** Wrong passwords per email (like the API: one person's typos never lock another). */
const failedSignIns = new Map<string, number>();

// ---- Mock sessions ----------------------------------------------------------------------
/**
 * JWT-shaped token (unsigned) so the proxy can route on `aal` and the 12-hour session
 * limit like a real session. `startedS` is the sign-in time (Supabase's `amr`), kept across
 * refreshes.
 */
function mockToken(email: string, aal: "aal1" | "aal2", startedS: number) {
  const b64 = (o: object) =>
    Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    sub: `mock-${Buffer.from(email).toString("hex").slice(0, 24)}`,
    email,
    aal,
    role: "authenticated",
    amr: [{ method: "password", timestamp: startedS }],
    iat: now,
    exp: now + 3600,
  };
  return `${b64({ alg: "none", typ: "JWT" })}.${b64(payload)}.mock`;
}

function mockSession(
  email: string,
  aal: "aal1" | "aal2",
  startedS = Math.floor(Date.now() / 1000),
) {
  return {
    access_token: mockToken(email, aal, startedS),
    refresh_token: `mock-refresh.${aal}.${Buffer.from(email).toString("base64url")}.${startedS}`,
    expires_at: new Date(Date.now() + 3600_000).toISOString(),
  };
}

const enrolledEmails = new Set<string>();
const pendingEnrolments = new Map<
  string,
  { factor_id: string; qr_code: string; secret: string; expires_at: string }
>();
const wrongCodes = new Map<string, { count: number; lockedUntil: number }>();

/**
 * Sign-out ends every session of the person (like the API): sessions that started before
 * this time (seconds) are refused with session_revoked.
 */
const signedOutAt = new Map<string, number>();

function caller(token: string | undefined) {
  const claims = decodeToken(token);
  if (!claims?.email || !claims.aal) {
    throw new ApiError(401, "UNAUTHORIZED", "Sign in to continue.");
  }
  const started = claims.amr?.[0]?.timestamp ?? 0;
  const revoked = signedOutAt.get(claims.email);
  if (revoked !== undefined && started < revoked) {
    throw new ApiError(
      401,
      "UNAUTHORIZED",
      "You signed out on another device, which signs you out everywhere. Sign in again to continue.",
      { reason: "session_revoked", revoked_because: "signed_out" },
    );
  }
  return { email: claims.email, aal: claims.aal };
}

function requireAal2(token: string | undefined) {
  const me = caller(token);
  if (me.aal !== "aal2") {
    throw new ApiError(
      403,
      "MFA_REQUIRED",
      "Enter your two-step code to continue.",
    );
  }
  if (me.email.includes("removed")) {
    // Demo: the staff role was deleted after this person signed in.
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this.");
  }
  return me;
}

const staff: StaffMember[] = [
  ["Priya Nair", "priya.ops@hearthly.local", "super_admin", true],
  ["Arjun Rao", "arjun.verify@hearthly.local", "verification", true],
  ["Meera Shah", "meera.fin@hearthly.local", "finance", true],
  ["Karan Bose", "karan.ops@hearthly.local", "ops", false],
].map(([n, e, r, m], i) => ({
  user_id:
    i === 0
      ? "00000000-0000-4000-8000-0000000000aa"
      : `00000000-0000-4000-8000-0000000001${i}0`,
  full_name: n as string,
  email: e as string,
  staff_role: r as StaffRole,
  mfa_enrolled: m as boolean,
  created_at: new Date(Date.now() - (i + 3) * 30 * 86_400_000).toISOString(),
}));

/** The staff list as it starts (resetMock restores it after invites and role changes). */
const staffSeed = staff.map((m) => ({ ...m }));

// ---- Staff invites and the audit log (mock) ----------------------------------------------
interface MockInvite extends StaffInvite {
  token: string;
}
let invites: MockInvite[] = [];
/** Emails mock mode "sent" (read them at /bff/admin/mock/outbox). */
let outbox: { to: string; subject: string; text: string; sent_at: string }[] =
  [];
const POLICY_SEED = {
  required_by: "2026-11-20" as string | null,
  updated_at: null as string | null,
  updated_by: null as string | null,
  updated_by_name: null as string | null,
};
let twoStep = { ...POLICY_SEED };

const ROLE_NAMES: StaffRole[] = [
  "super_admin",
  "ops",
  "verification",
  "finance",
  "support",
];

function seedAudit(): AuditLogItem[] {
  const at = (hoursAgo: number) =>
    new Date(Date.now() - hoursAgo * 3_600_000).toISOString();
  return staff.flatMap((m, i) => [
    {
      id: `aud-${i}-in`,
      created_at: at(i * 5 + 1),
      actor_id: m.user_id,
      actor_name: m.full_name,
      actor_email: m.email,
      action: "admin.sign_in.success",
      target_type: "user",
      target_id: m.user_id,
      target_name: m.full_name,
      metadata: {
        email: m.email,
        staff_role: m.staff_role,
        user_agent: "Chrome 142 on macOS",
      },
      ip: `203.0.113.${10 + i}`,
    },
    {
      id: `aud-${i}-mfa`,
      created_at: at(i * 5 + 0.99),
      actor_id: m.user_id,
      actor_name: m.full_name,
      actor_email: m.email,
      action: "admin.mfa_verified",
      target_type: "user",
      target_id: m.user_id,
      target_name: m.full_name,
      metadata: { staff_role: m.staff_role, user_agent: "Chrome 142 on macOS" },
      ip: `203.0.113.${10 + i}`,
    },
  ]);
}
let audit: AuditLogItem[] = seedAudit();

function record(
  token: string | undefined,
  action: string,
  target: { type: string; id: string; name?: string | null },
  metadata: Record<string, unknown>,
) {
  const email = decodeToken(token)?.email ?? null;
  const actor = staff.find((m) => m.email === email) ?? staff[0];
  audit.unshift({
    id: `aud-${Date.now()}-${audit.length}`,
    created_at: new Date().toISOString(),
    actor_id: actor.user_id,
    actor_name: actor.full_name,
    actor_email: actor.email,
    action,
    target_type: target.type,
    target_id: target.id,
    target_name: target.name ?? null,
    metadata,
    ip: "203.0.113.10",
  });
}

/** An invite as the API lists it (never with its token). */
const inviteView = (v: MockInvite): StaffInvite => ({
  id: v.id,
  email: v.email,
  staff_role: v.staff_role,
  invited_by: v.invited_by,
  invited_by_name: v.invited_by_name,
  created_at: v.created_at,
  expires_at: v.expires_at,
  expired: Date.parse(v.expires_at) <= Date.now(),
});

const openInvite = (token: unknown) =>
  invites.find((i) => i.token === token) ?? null;

const inviteInvalid = () =>
  new ApiError(
    404,
    "INVITE_INVALID",
    "This invite link is not valid any more. Ask a super admin for a new one.",
    { status: "not_found" },
  );

const delay = (ms = 250) => new Promise((r) => setTimeout(r, ms));

function queueStatus(r: Row): QueueStatus {
  if (r.upi === "failed") return "name_mismatch";
  if (r.police !== "passed") {
    const untouched =
      r.police === "not_started" &&
      r.skill === "not_started" &&
      r.upi === "not_started";
    return untouched && r.hoursAgo <= 24 ? "new" : "police_pending";
  }
  if (r.skill !== "passed") return "skill_test_due";
  return "ready_to_approve";
}

const since = (r: Row) =>
  new Date(Date.now() - r.hoursAgo * 3_600_000).toISOString();

function checksOf(r: Row): VerificationChecks {
  return {
    phone_otp: "passed",
    aadhaar_ekyc:
      r.police === "not_started" && r.upi === "not_started"
        ? "pending"
        : "passed",
    photo_match: r.upi === "not_started" ? "pending" : "passed",
    upi_name: r.upi,
    police: r.police,
    skill_test: r.skill,
  };
}

function detailOf(r: MockPartner): VerificationDetail {
  const submitted = since(r);
  const can = r.police === "passed";
  const partner: PartnerProfile & { full_name: string; phone: string } = {
    user_id: r.id,
    full_name: r.name,
    phone: r.phone,
    trade: r.trade,
    experience_years: r.years,
    work_area: r.area,
    referral_code: null,
    kyc_name: r.kycName,
    aadhaar_masked: "XXXX XXXX 4821",
    aadhaar_status: "passed",
    selfie_status: "passed",
    police_consent_at: r.police === "not_started" ? null : submitted,
    police_status: r.police,
    skill_test_status: r.skill,
    upi_id: `${r.name.split(" ")[0].toLowerCase()}@upi`,
    upi_name: r.upiName,
    upi_status: r.upi,
    status: r.status,
    review_reason: null,
    helper_only: r.helperOnly,
    online: false,
    submitted_at: submitted,
    approved_at: null,
    created_at: submitted,
    updated_at: submitted,
  };
  return {
    partner,
    checks: checksOf(r),
    can_approve: can,
    approve_blocked_reason: can ? undefined : "waiting for police verification",
    helper_only_until_skill_test: r.skill !== "passed",
  };
}

const waiting = () => store.filter((r) => r.status === "under_review");

export async function handleMock(
  method: string,
  url: string,
  body?: unknown,
  token?: string,
): Promise<unknown> {
  await delay();
  const [path, qs = ""] = url.split("?");
  const q = new URLSearchParams(qs);
  const b = (body ?? {}) as Record<string, unknown>;

  if (method === "POST" && path === "/admin/auth/sign-in") {
    const { email = "", password = "" } = b as {
      email?: string;
      password?: string;
    };
    const locked = () =>
      new ApiError(423, "ACCOUNT_LOCKED", "Account locked.", {
        locked_until: new Date(Date.now() + 15 * 60_000).toISOString(),
      });
    if (email.includes("locked")) throw locked();
    if (email.includes("customer"))
      throw new ApiError(403, "NOT_ADMIN", "This account has no admin access.");
    const key = email.trim().toLowerCase();
    if (password === "wrong") {
      const failed = (failedSignIns.get(key) ?? 0) + 1;
      // The fifth wrong password returns ACCOUNT_LOCKED directly.
      if (failed >= 5) {
        failedSignIns.delete(key);
        throw locked();
      }
      failedSignIns.set(key, failed);
      throw new ApiError(
        401,
        "INVALID_CREDENTIALS",
        "Wrong email or password.",
        { attempts_left: 5 - failed },
      );
    }
    failedSignIns.delete(key);
    if (!email.includes("new")) enrolledEmails.add(email);
    return {
      session: mockSession(email, "aal1"),
      mfa: { enrolled: enrolledEmails.has(email) },
      staff_role: MOCK_ROLE,
      landing: landingFor(MOCK_ROLE),
    };
  }

  if (method === "POST" && path === "/admin/auth/refresh") {
    const [, aal, email64, started] = String(b.refresh_token ?? "").split(".");
    const startedS = Number(started);
    if (!email64 || (aal !== "aal1" && aal !== "aal2") || !startedS)
      throw new ApiError(401, "UNAUTHORIZED", "Your session has expired.");
    if (Date.now() - startedS * 1000 > SESSION_MAX_AGE_S * 1000)
      throw new ApiError(
        401,
        "UNAUTHORIZED",
        `You were signed out because admin sessions last ${SESSION_MAX_HOURS} hours. Sign in again.`,
        { reason: "session_limit", max_hours: SESSION_MAX_HOURS },
      );
    return {
      session: mockSession(
        Buffer.from(email64, "base64url").toString(),
        aal,
        startedS,
      ),
    };
  }

  if (method === "POST" && path === "/admin/auth/sign-out") {
    const me = caller(token);
    // Everywhere, like the API: other open consoles hear it on their event stream.
    signedOutAt.set(me.email, Math.floor(Date.now() / 1000));
    return undefined;
  }

  if (method === "GET" && path === "/admin/auth/mfa") {
    const me = caller(token);
    return { enrolled: enrolledEmails.has(me.email) };
  }

  if (method === "POST" && path === "/admin/auth/mfa/enrol") {
    const me = caller(token);
    if (enrolledEmails.has(me.email))
      throw new ApiError(409, "MFA_ALREADY_ENROLLED", "Already set up.");
    // Idempotent, like the API: the same enrolment on every reload until it expires.
    const existing = pendingEnrolments.get(me.email);
    if (existing && Date.parse(existing.expires_at) > Date.now())
      return existing;
    const created = {
      factor_id: "mock-factor",
      qr_code: "",
      secret: "JBSW Y3DP EHPK 3PXP",
      expires_at: new Date(Date.now() + 15 * 60_000).toISOString(),
    };
    pendingEnrolments.set(me.email, created);
    return created;
  }

  if (method === "POST" && path === "/admin/auth/mfa/verify") {
    const me = caller(token);
    const state = wrongCodes.get(me.email) ?? { count: 0, lockedUntil: 0 };
    const lockedErr = () =>
      new ApiError(423, "MFA_LOCKED", "Too many wrong codes.", {
        locked_until: new Date(state.lockedUntil).toISOString(),
      });
    if (state.lockedUntil > Date.now()) throw lockedErr();
    if (b.code !== "123456") {
      state.count += 1;
      if (state.count >= 5) {
        state.count = 0;
        state.lockedUntil = Date.now() + 15 * 60_000;
        wrongCodes.set(me.email, state);
        throw lockedErr();
      }
      wrongCodes.set(me.email, state);
      throw new ApiError(400, "MFA_INVALID_CODE", "That code is not right.", {
        attempts_left: 5 - state.count,
      });
    }
    wrongCodes.delete(me.email);
    pendingEnrolments.delete(me.email);
    enrolledEmails.add(me.email);
    const startedS = decodeToken(token)?.amr?.[0]?.timestamp;
    return {
      session: mockSession(me.email, "aal2", startedS),
      staff_role: MOCK_ROLE,
      landing: landingFor(MOCK_ROLE),
    };
  }

  // The invite link's page: public (no account yet).
  if (method === "POST" && path === "/admin/auth/invite/lookup") {
    const inv = openInvite(b.token);
    if (!inv) throw inviteInvalid();
    return {
      email: inv.email,
      staff_role: inv.staff_role,
      expires_at: inv.expires_at,
      invited_by_name: inv.invited_by_name,
    };
  }
  if (method === "POST" && path === "/admin/auth/invite/accept") {
    const inv = openInvite(b.token);
    if (!inv) throw inviteInvalid();
    const name = String(b.full_name ?? "").trim();
    if (!name || String(b.password ?? "").length < 12)
      throw new ApiError(400, "VALIDATION_FAILED", "Invalid body.");
    const id = `00000000-0000-4000-8000-${String(Date.now()).slice(-12).padStart(12, "0")}`;
    staff.push({
      user_id: id,
      full_name: name,
      email: inv.email,
      staff_role: inv.staff_role,
      mfa_enrolled: false,
      created_at: new Date().toISOString(),
    });
    invites = invites.filter((i) => i.id !== inv.id);
    audit.unshift({
      id: `aud-${Date.now()}-acc`,
      created_at: new Date().toISOString(),
      actor_id: id,
      actor_name: name,
      actor_email: inv.email,
      action: "admin.staff.invite_accepted",
      target_type: "staff_invite",
      target_id: inv.id,
      target_name: null,
      metadata: { email: inv.email, staff_role: inv.staff_role },
      ip: "203.0.113.10",
    });
    return { email: inv.email, staff_role: inv.staff_role };
  }

  // Everything below is an admin route: two-step code required.
  requireAal2(token);

  if (method === "GET" && path === "/admin/me") {
    const startedS =
      decodeToken(token)?.amr?.[0]?.timestamp ?? Math.floor(Date.now() / 1000);
    const me: AdminMe = {
      profile: {
        id: "00000000-0000-4000-8000-0000000000aa",
        email: "priya.ops@hearthly.local",
        full_name: "Priya Nair",
        avatar_url: null,
        phone: null,
        role: "admin",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      staff_role: MOCK_ROLE,
      landing: landingFor(MOCK_ROLE),
      access: accessFor(MOCK_ROLE) satisfies AdminArea[],
      session: {
        started_at: new Date(startedS * 1000).toISOString(),
        ends_at: new Date((startedS + SESSION_MAX_AGE_S) * 1000).toISOString(),
        max_hours: SESSION_MAX_HOURS,
      },
    };
    return me;
  }
  if (method === "GET" && path === "/admin/staff") {
    if (MOCK_ROLE !== "super_admin")
      throw new ApiError(403, "FORBIDDEN", "Not allowed for your role.");
    return {
      items: staff.map((m) => ({
        ...m,
        mfa_required_by: m.mfa_enrolled ? null : twoStep.required_by,
      })),
    };
  }
  const reset = /^\/admin\/staff\/([^/]+)\/mfa-reset$/.exec(path);
  if (method === "POST" && reset) {
    const m = staff.find((x) => x.user_id === reset[1]);
    if (!m) throw new ApiError(404, "NOT_FOUND", "Staff member not found.");
    // Same rules as the API: not your own, and only when two-step is set up.
    if (m.email === caller(token).email)
      throw new ApiError(
        403,
        "CANNOT_RESET_OWN_MFA",
        "You cannot reset your own two-step sign-in. Ask another super admin.",
      );
    if (!m.mfa_enrolled)
      throw new ApiError(
        409,
        "MFA_NOT_ENROLLED",
        "This person has not set up two-step sign-in yet.",
      );
    m.mfa_enrolled = false;
    return undefined;
  }

  const superAdminOnly = () => {
    if (MOCK_ROLE !== "super_admin")
      throw new ApiError(403, "FORBIDDEN", "Not allowed for your role.");
  };
  if (method === "GET" && path === "/admin/mock/outbox") {
    superAdminOnly();
    return { items: outbox };
  }
  if (method === "GET" && path === "/admin/staff/two-step-policy") {
    superAdminOnly();
    return twoStep;
  }
  if (method === "PUT" && path === "/admin/staff/two-step-policy") {
    superAdminOnly();
    const d = b.required_by;
    const today = new Date(Date.now() + 5.5 * 3_600_000)
      .toISOString()
      .slice(0, 10);
    if (
      d !== null &&
      (typeof d !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d) || d < today)
    )
      throw new ApiError(400, "VALIDATION_FAILED", "Invalid body.");
    if (d !== twoStep.required_by) {
      record(
        token,
        "admin.staff.two_step_deadline_changed",
        { type: "settings", id: "staff_mfa_required_by" },
        { from: twoStep.required_by, to: d },
      );
      twoStep = {
        required_by: d as string | null,
        updated_at: new Date().toISOString(),
        updated_by: staff[0].user_id,
        updated_by_name: staff[0].full_name,
      };
    }
    return twoStep;
  }
  if (method === "GET" && path === "/admin/staff/invites") {
    superAdminOnly();
    return { items: invites.map(inviteView) };
  }
  if (method === "POST" && path === "/admin/staff/invites") {
    superAdminOnly();
    const email = String(b.email ?? "")
      .trim()
      .toLowerCase();
    const role = b.staff_role as StaffRole;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !ROLE_NAMES.includes(role))
      throw new ApiError(400, "VALIDATION_FAILED", "Invalid body.");
    if (staff.some((m) => m.email === email))
      throw new ApiError(
        409,
        "ALREADY_STAFF",
        "This person is already a staff member.",
      );
    if (email.includes("taken"))
      throw new ApiError(
        409,
        "EMAIL_IN_USE",
        "This email already belongs to a Hearthly account that is not staff. Use another email.",
      );
    const open = invites.find((i) => i.email === email);
    if (open && Date.parse(open.expires_at) > Date.now())
      throw new ApiError(
        409,
        "INVITE_PENDING",
        "This email already has a pending invite. Revoke it first to send a new one.",
      );
    invites = invites.filter((i) => i.email !== email);
    const inviter = staff[0];
    const inv: MockInvite = {
      id: `inv-${Date.now()}`,
      email,
      staff_role: role,
      invited_by: inviter.user_id,
      invited_by_name: inviter.full_name,
      created_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 7 * 86_400_000).toISOString(),
      token: Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString(
        "base64url",
      ),
    };
    invites.unshift(inv);
    record(
      token,
      "admin.staff.invited",
      { type: "staff_invite", id: inv.id },
      {
        email,
        staff_role: role,
      },
    );
    // Mock mode has no email and never logs the link: it goes to the mock outbox.
    outbox.unshift({
      to: email,
      subject: "Your invite to Hearthly Admin",
      text: `${inviter.full_name} invited you to Hearthly Admin as ${role}. Set your name and password: /invite#token=${inv.token}`,
      sent_at: new Date().toISOString(),
    });
    return inviteView(inv);
  }
  const invitePath = /^\/admin\/staff\/invites\/([^/]+)$/.exec(path);
  if (method === "DELETE" && invitePath) {
    superAdminOnly();
    const inv = invites.find((i) => i.id === decodeURIComponent(invitePath[1]));
    if (!inv)
      throw new ApiError(
        404,
        "NOT_FOUND",
        "There is no open invite with this id.",
      );
    invites = invites.filter((i) => i !== inv);
    record(
      token,
      "admin.staff.invite_revoked",
      { type: "staff_invite", id: inv.id },
      {
        email: inv.email,
        staff_role: inv.staff_role,
      },
    );
    return undefined;
  }
  const memberPath = /^\/admin\/staff\/([^/]+)$/.exec(path);
  if (method === "PATCH" && memberPath) {
    superAdminOnly();
    const m = staff.find(
      (x) => x.user_id === decodeURIComponent(memberPath[1]),
    );
    if (!m) throw new ApiError(404, "NOT_FOUND", "Staff member not found.");
    if (m.email === caller(token).email)
      throw new ApiError(
        403,
        "CANNOT_CHANGE_OWN_ROLE",
        "You cannot change your own role. Ask another super admin.",
      );
    const role = b.staff_role as StaffRole;
    if (!ROLE_NAMES.includes(role))
      throw new ApiError(400, "VALIDATION_FAILED", "Invalid body.");
    if (role !== m.staff_role) {
      record(
        token,
        "admin.staff.role_changed",
        { type: "user", id: m.user_id, name: m.full_name },
        {
          from: m.staff_role,
          to: role,
        },
      );
      m.staff_role = role;
      // Like the API: the person is signed out everywhere.
      signedOutAt.set(m.email ?? "", Math.floor(Date.now() / 1000));
    }
    return {
      user_id: m.user_id,
      staff_role: m.staff_role,
      created_at: m.created_at,
    };
  }
  if (method === "GET" && path === "/admin/audit-logs") {
    superAdminOnly();
    const page = Number(q.get("page") ?? 1);
    const size = Number(q.get("page_size") ?? 20);
    const rows = audit.filter(
      (e) =>
        (!q.get("actor_id") || e.actor_id === q.get("actor_id")) &&
        (!q.get("action") || e.action === q.get("action")) &&
        (!q.get("target_type") || e.target_type === q.get("target_type")) &&
        (!q.get("from") ||
          e.created_at >= new Date(q.get("from")!).toISOString()) &&
        (!q.get("to") || e.created_at < new Date(q.get("to")!).toISOString()),
    );
    return {
      items: rows.slice((page - 1) * size, page * size),
      total: rows.length,
      page,
      page_size: size,
    };
  }

  if (method === "GET" && path === "/admin/verification") {
    const status = q.get("status");
    const term = (q.get("q") ?? "").toLowerCase();
    const page = Number(q.get("page") ?? 1);
    const size = Number(q.get("page_size") ?? 20);
    const all = waiting().filter(
      (r) =>
        (!status || queueStatus(r) === status) &&
        (!term ||
          r.name.toLowerCase().includes(term) ||
          r.phone.includes(term)),
    );
    const items: VerificationListItem[] = all
      .slice((page - 1) * size, page * size)
      .map((r) => ({
        user_id: r.id,
        full_name: r.name,
        phone: r.phone,
        trade: r.trade,
        queue_status: queueStatus(r),
        waiting_since: since(r),
        checks: checksOf(r),
      }));
    const res: Paged<VerificationListItem> = {
      items,
      total: all.length,
      page,
      page_size: size,
    };
    return res;
  }

  const m = /^\/admin\/verification\/([^/]+)(?:\/([a-z-]+))?$/.exec(path);
  if (m) {
    const row = store.find((r) => r.id === decodeURIComponent(m[1]));
    if (!row) throw new ApiError(404, "NOT_FOUND", "Worker not found.");
    const action = m[2];
    if (method === "GET" && !action) return detailOf(row);
    if (method === "POST" && action === "approve") {
      if (row.police !== "passed")
        throw new ApiError(
          409,
          "APPROVAL_BLOCKED",
          "Police verification has not passed.",
        );
      row.status = "approved";
      row.helperOnly = row.skill !== "passed";
      return detailOf(row);
    }
    if (method === "POST" && action === "reject") {
      if (
        String(b.reason ?? "")
          .toLowerCase()
          .includes("fail")
      )
        throw new ApiError(
          500,
          "INTERNAL_SERVER_ERROR",
          "Could not send the SMS.",
        );
      row.status = "not_approved";
      return detailOf(row);
    }
    if (method === "POST" && action === "request-document") {
      const docs = ["aadhaar", "selfie", "upi", "police_form", "other"];
      if (
        !docs.includes(String(b.document)) ||
        String(b.note ?? "").length > 500
      )
        throw new ApiError(400, "VALIDATION_FAILED", "Invalid body.");
      return { ok: true };
    }
    if (method === "POST" && action === "chase-police") return { ok: true };
    if (method === "PATCH" && action === "checks") {
      if (b.police) row.police = b.police as CheckStatus;
      if (b.skill_test) row.skill = b.skill_test as CheckStatus;
      return detailOf(row);
    }
  }

  throw new ApiError(404, "NOT_FOUND", `No mock for ${method} ${path}`);
}

/**
 * GET /admin/auth/session/events in mock mode: the same Server-Sent Events as the API. It
 * notices a sign-out on another tab or browser within a second.
 */
export function mockSessionEvents(
  token: string | undefined,
  signal?: AbortSignal,
): ReadableStream<Uint8Array> {
  requireAal2(token);
  const enc = new TextEncoder();
  const started = decodeToken(token)?.amr?.[0]?.timestamp ?? 0;
  const endsAt = (started + SESSION_MAX_AGE_S) * 1000;
  let timer: ReturnType<typeof setInterval> | undefined;
  return new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (text: string) => controller.enqueue(enc.encode(text));
      const stop = () => {
        clearInterval(timer);
        try {
          controller.close();
        } catch {
          // already closed
        }
      };
      send(
        `retry: 3000\nevent: ready\ndata: ${JSON.stringify({ ends_at: new Date(endsAt).toISOString(), max_hours: SESSION_MAX_HOURS })}\n\n`,
      );
      const opened = Date.now();
      timer = setInterval(() => {
        try {
          caller(token);
        } catch (e) {
          if (e instanceof ApiError) {
            send(`event: ended\ndata: ${JSON.stringify(e.toBody())}\n\n`);
          }
          stop();
          return;
        }
        if (Date.now() - opened > 270_000) stop();
        else if ((Date.now() - opened) % 25_000 < 1_000) send(": ping\n\n");
      }, 1_000);
      signal?.addEventListener("abort", stop);
    },
    cancel() {
      clearInterval(timer);
    },
  });
}

/** Test helper. */
export function resetMock() {
  signedOutAt.clear();
  failedSignIns.clear();
  enrolledEmails.clear();
  pendingEnrolments.clear();
  wrongCodes.clear();
  staff.splice(0, staff.length, ...staffSeed.map((m) => ({ ...m })));
  invites = [];
  outbox = [];
  twoStep = { ...POLICY_SEED };
  audit = seedAudit();
  store = seed.map((r) => ({
    ...r,
    status: "under_review",
    helperOnly: false,
  }));
}
