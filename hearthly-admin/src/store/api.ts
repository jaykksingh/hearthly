import type { SerializedError } from "@reduxjs/toolkit";
import { createApi, type BaseQueryFn } from "@reduxjs/toolkit/query/react";
import { NETWORK_ERROR_MESSAGE, safeMessage } from "@/lib/api/http";
import type {
  AdminMe,
  AuditLogItem,
  AuditLogQuery,
  CheckStatus,
  InviteLookup,
  StaffInvite,
  StaffRole,
  TwoStepPolicy,
  DocumentKind,
  MfaEnrolment,
  MfaStatus,
  MfaVerifyResult,
  Paged,
  SignInResult,
  StaffMember,
  VerificationDetail,
  VerificationListItem,
  VerificationQuery,
} from "@/lib/api/types";
import { deriveQueueStatus } from "@/features/verification/status";
import { sessionEnded, type SessionEnd } from "./sessionSlice";

export interface ApiArgs {
  path: string;
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Record<string, string | number | undefined | null>;
}

/** Serializable API error (RTK keeps errors in the store). */
export interface ApiErrorData {
  status: number;
  code: string;
  /** Safe to show staff. */
  message: string;
  details?: Record<string, unknown>;
}

/** All browser calls go to the same-origin /bff route, which calls hearthly-api. */
export const BFF = "/bff";

function withQuery(path: string, query?: ApiArgs["query"]) {
  if (!query) return path;
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== "") sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `${path}?${s}` : path;
}

/** Endpoints whose errors the form handles itself (they never end the session). */
const FORM_ENDPOINTS = new Set([
  "signIn",
  "verifyMfa",
  "lookupInvite",
  "acceptInvite",
]);
/** Endpoints about the session itself (a 403 there means the person lost access). */
const SESSION_ENDPOINTS = new Set([
  "getMe",
  "getMfaStatus",
  "getMfaEnrolment",
  "sessionEvents",
]);

/** Whether an API error ends the session, and why (see sessionSlice). */
export function sessionEndFor(
  endpoint: string,
  e: ApiErrorData,
): SessionEnd | null {
  if (FORM_ENDPOINTS.has(endpoint)) return null;
  if (e.code === "UNAUTHORIZED") {
    const d = e.details ?? {};
    if (d.reason === "session_limit") {
      return {
        reason: "session_limit",
        hours: typeof d.max_hours === "number" ? d.max_hours : undefined,
      };
    }
    if (d.reason === "session_revoked") {
      return {
        reason: "session_revoked",
        because:
          typeof d.revoked_because === "string" ? d.revoked_because : undefined,
      };
    }
    return { reason: "expired" };
  }
  if (e.code === "NOT_ADMIN") return { reason: "forbidden" };
  if (e.code === "MFA_REQUIRED") return { reason: "mfa" };
  // 403 from /admin/me or the two-step endpoints means "not admin staff any more"; on
  // other routes it is a page the role cannot use, which the page shows instead.
  if (e.code === "FORBIDDEN" && SESSION_ENDPOINTS.has(endpoint))
    return { reason: "forbidden" };
  return null;
}

const baseQuery: BaseQueryFn<ApiArgs, unknown, ApiErrorData> = async (
  args,
  { signal, dispatch, endpoint },
) => {
  let res: Response;
  try {
    res = await fetch(`${BFF}${withQuery(args.path, args.query)}`, {
      method: args.method ?? "GET",
      headers:
        args.body === undefined
          ? { Accept: "application/json" }
          : { Accept: "application/json", "Content-Type": "application/json" },
      body: args.body === undefined ? undefined : JSON.stringify(args.body),
      credentials: "same-origin",
      cache: "no-store",
      signal,
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") {
      return {
        error: { status: 0, code: "ABORTED", message: "Request cancelled." },
      };
    }
    return {
      error: {
        status: 0,
        code: "NETWORK_ERROR",
        message: NETWORK_ERROR_MESSAGE,
      },
    };
  }
  if (res.status === 204) return { data: null };
  const json = (await res.json().catch(() => null)) as {
    data?: unknown;
    error?: {
      code: string;
      message: string;
      details?: Record<string, unknown>;
    };
  } | null;
  if (!res.ok || json?.error) {
    const err = json?.error;
    const error: ApiErrorData = {
      status: res.status,
      code: err?.code ?? "INTERNAL_SERVER_ERROR",
      message: safeMessage(
        err?.code ?? "",
        err?.message ?? `Request failed (${res.status})`,
      ),
      details: err?.details,
    };
    const end = sessionEndFor(endpoint, error);
    if (end) dispatch(sessionEnded(end));
    return { error };
  }
  return { data: json?.data ?? null };
};

export function isApiErrorData(e: unknown): e is ApiErrorData {
  if (typeof e !== "object" || e === null || e instanceof Error) return false;
  const x = e as Partial<ApiErrorData>;
  return (
    typeof x.status === "number" &&
    typeof x.code === "string" &&
    typeof x.message === "string"
  );
}

/** Message for any error an RTK hook or unwrap() can produce. */
export function apiErrorMessage(
  e: ApiErrorData | SerializedError | unknown,
): string {
  if (isApiErrorData(e)) return e.message;
  if (e && typeof e === "object" && "message" in e && e.message)
    return String(e.message);
  return "Something went wrong. Try again.";
}

const LIST = { type: "Verification" as const, id: "LIST" };

/**
 * The one data layer of the admin console (RTK Query): every API call goes through here,
 * so caching, loading states and invalidation are consistent across pages.
 * Contract: hearthly-docs API_CONTRACT_M1.md (admin side).
 */
export const hearthlyApi = createApi({
  reducerPath: "hearthlyApi",
  baseQuery,
  tagTypes: [
    "Me",
    "Mfa",
    "Staff",
    "StaffInvites",
    "TwoStepPolicy",
    "Audit",
    "Verification",
  ],
  endpoints: (build) => ({
    // ---- Sign-in (ADM-AUTH-01/02) -------------------------------------------------------
    signIn: build.mutation<SignInResult, { email: string; password: string }>({
      query: (body) => ({ path: "/admin/auth/sign-in", method: "POST", body }),
      invalidatesTags: ["Mfa"],
    }),
    getMfaStatus: build.query<MfaStatus, void>({
      query: () => ({ path: "/admin/auth/mfa" }),
      providesTags: ["Mfa"],
      keepUnusedDataFor: 0,
    }),
    /**
     * Idempotent on the server (same QR on reload). A query, not a mutation, so that
     * simultaneous callers (React's double mount in dev, re-renders) share one request.
     */
    getMfaEnrolment: build.query<MfaEnrolment, void>({
      query: () => ({ path: "/admin/auth/mfa/enrol", method: "POST" }),
      providesTags: ["Mfa"],
      keepUnusedDataFor: 0,
    }),
    verifyMfa: build.mutation<MfaVerifyResult, { code: string }>({
      query: (body) => ({
        path: "/admin/auth/mfa/verify",
        method: "POST",
        body,
      }),
    }),

    // ---- Session ------------------------------------------------------------------------
    getMe: build.query<AdminMe, void>({
      query: () => ({ path: "/admin/me" }),
      providesTags: ["Me"],
    }),

    // ---- Staff (ADM-AUTH-04) ------------------------------------------------------------
    listStaff: build.query<StaffMember[], void>({
      query: () => ({ path: "/admin/staff" }),
      transformResponse: (r: { items: StaffMember[] }) => r.items,
      providesTags: ["Staff"],
    }),
    resetStaffMfa: build.mutation<null, string>({
      query: (userId) => ({
        path: `/admin/staff/${encodeURIComponent(userId)}/mfa-reset`,
        method: "POST",
      }),
      async onQueryStarted(userId, { dispatch, queryFulfilled }) {
        const patch = dispatch(
          hearthlyApi.util.updateQueryData("listStaff", undefined, (draft) => {
            const row = draft.find((s) => s.user_id === userId);
            if (row) row.mfa_enrolled = false;
          }),
        );
        try {
          await queryFulfilled;
        } catch {
          patch.undo();
        }
      },
      invalidatesTags: ["Staff", "Audit"],
    }),

    // ---- Staff invites and roles (ADM-STF-02/03) ----------------------------------------
    listStaffInvites: build.query<StaffInvite[], void>({
      query: () => ({ path: "/admin/staff/invites" }),
      transformResponse: (r: { items: StaffInvite[] }) => r.items,
      providesTags: ["StaffInvites"],
    }),
    inviteStaff: build.mutation<
      StaffInvite,
      { email: string; staff_role: StaffRole }
    >({
      query: (body) => ({ path: "/admin/staff/invites", method: "POST", body }),
      invalidatesTags: (_r, error) => (error ? [] : ["StaffInvites", "Audit"]),
    }),
    revokeStaffInvite: build.mutation<null, string>({
      query: (id) => ({
        path: `/admin/staff/invites/${encodeURIComponent(id)}`,
        method: "DELETE",
      }),
      invalidatesTags: ["StaffInvites", "Audit"],
    }),
    changeStaffRole: build.mutation<
      StaffMember,
      { userId: string; staff_role: StaffRole }
    >({
      query: ({ userId, staff_role }) => ({
        path: `/admin/staff/${encodeURIComponent(userId)}`,
        method: "PATCH",
        body: { staff_role },
      }),
      invalidatesTags: (_r, error) => (error ? [] : ["Staff", "Audit"]),
    }),
    getTwoStepPolicy: build.query<TwoStepPolicy, void>({
      query: () => ({ path: "/admin/staff/two-step-policy" }),
      providesTags: ["TwoStepPolicy"],
    }),
    setTwoStepPolicy: build.mutation<TwoStepPolicy, string | null>({
      query: (required_by) => ({
        path: "/admin/staff/two-step-policy",
        method: "PUT",
        body: { required_by },
      }),
      invalidatesTags: (_r, error) =>
        error ? [] : ["TwoStepPolicy", "Staff", "Audit"],
    }),
    /** Public: the invite link's page. A read, so simultaneous callers share one request. */
    lookupInvite: build.query<InviteLookup, string>({
      query: (token) => ({
        path: "/admin/auth/invite/lookup",
        method: "POST",
        body: { token },
      }),
      keepUnusedDataFor: 0,
    }),
    acceptInvite: build.mutation<
      { email: string; staff_role: StaffRole },
      { token: string; full_name: string; password: string }
    >({
      query: (body) => ({
        path: "/admin/auth/invite/accept",
        method: "POST",
        body,
      }),
    }),

    // ---- Audit log (ADM-AUD-01) ---------------------------------------------------------
    listAuditLogs: build.query<Paged<AuditLogItem>, AuditLogQuery>({
      query: (q) => ({ path: "/admin/audit-logs", query: { ...q } }),
      providesTags: ["Audit"],
    }),

    // ---- Verification queue (ADM-VER) ---------------------------------------------------
    listVerification: build.query<
      Paged<VerificationListItem>,
      VerificationQuery
    >({
      query: (q) => ({ path: "/admin/verification", query: { ...q } }),
      providesTags: [LIST],
    }),
    getVerification: build.query<VerificationDetail, string>({
      query: (id) => ({
        path: `/admin/verification/${encodeURIComponent(id)}`,
      }),
      providesTags: (_r, _e, id) => [{ type: "Verification", id }],
    }),
    approveWorker: build.mutation<VerificationDetail, string>({
      query: (id) => ({
        path: `/admin/verification/${encodeURIComponent(id)}/approve`,
        method: "POST",
      }),
      onQueryStarted: (id, api) => removeFromLists(id, api),
      invalidatesTags: (_r, error, id) =>
        error ? [] : [LIST, { type: "Verification", id }],
    }),
    rejectWorker: build.mutation<
      VerificationDetail,
      { id: string; reason: string }
    >({
      query: ({ id, reason }) => ({
        path: `/admin/verification/${encodeURIComponent(id)}/reject`,
        method: "POST",
        body: { reason },
      }),
      onQueryStarted: ({ id }, api) => removeFromLists(id, api),
      invalidatesTags: (_r, error, { id }) =>
        error ? [] : [LIST, { type: "Verification", id }],
    }),
    requestDocument: build.mutation<
      { ok: true },
      { id: string; document: DocumentKind; note?: string }
    >({
      query: ({ id, document, note }) => ({
        path: `/admin/verification/${encodeURIComponent(id)}/request-document`,
        method: "POST",
        body: { document, ...(note ? { note } : {}) },
      }),
    }),
    chasePolice: build.mutation<{ ok: true }, string>({
      query: (id) => ({
        path: `/admin/verification/${encodeURIComponent(id)}/chase-police`,
        method: "POST",
      }),
    }),
    updateChecks: build.mutation<
      VerificationDetail,
      { id: string; checks: { police?: CheckStatus; skill_test?: CheckStatus } }
    >({
      query: ({ id, checks }) => ({
        path: `/admin/verification/${encodeURIComponent(id)}/checks`,
        method: "PATCH",
        body: checks,
      }),
      async onQueryStarted(
        { id, checks },
        { dispatch, getState, queryFulfilled },
      ) {
        const patches = [
          dispatch(
            hearthlyApi.util.updateQueryData("getVerification", id, (d) => {
              Object.assign(d.checks, checks);
              const passed = d.checks.police === "passed";
              d.can_approve = passed;
              d.approve_blocked_reason = passed
                ? undefined
                : "waiting for police verification";
            }),
          ),
        ];
        for (const {
          endpointName,
          originalArgs,
        } of hearthlyApi.util.selectInvalidatedBy(getState(), [LIST])) {
          if (endpointName !== "listVerification") continue;
          patches.push(
            dispatch(
              hearthlyApi.util.updateQueryData(
                "listVerification",
                originalArgs as VerificationQuery,
                (l) => {
                  const row = l.items.find((i) => i.user_id === id);
                  if (!row) return;
                  Object.assign(row.checks, checks);
                  // Still "new" until a check has a result (contract rule 5).
                  const open = (c: CheckStatus) =>
                    c === "not_started" || c === "pending";
                  if (
                    row.queue_status === "new" &&
                    open(row.checks.police) &&
                    open(row.checks.skill_test)
                  )
                    return;
                  row.queue_status = deriveQueueStatus({
                    upi_status: row.checks.upi_name,
                    police_status: row.checks.police,
                    skill_test_status: row.checks.skill_test,
                  });
                },
              ),
            ),
          );
        }
        try {
          await queryFulfilled;
        } catch {
          patches.forEach((p) => p.undo());
        }
      },
      invalidatesTags: (_r, error, { id }) =>
        error ? [] : [LIST, { type: "Verification", id }],
    }),
  }),
});

/** Optimistically drops a worker from every cached queue page; rolls back on failure. */
async function removeFromLists(
  id: string,
  {
    dispatch,
    getState,
    queryFulfilled,
  }: {
    dispatch: (a: unknown) => unknown;
    getState: () => unknown;
    queryFulfilled: Promise<unknown>;
  },
) {
  const undo: Array<() => void> = [];
  for (const {
    endpointName,
    originalArgs,
  } of hearthlyApi.util.selectInvalidatedBy(getState() as never, [LIST])) {
    if (endpointName !== "listVerification") continue;
    const patch = dispatch(
      hearthlyApi.util.updateQueryData(
        "listVerification",
        originalArgs as VerificationQuery,
        (l) => {
          const before = l.items.length;
          l.items = l.items.filter((i) => i.user_id !== id);
          if (l.items.length < before) l.total = Math.max(0, l.total - 1);
        },
      ),
    ) as { undo: () => void };
    undo.push(patch.undo);
  }
  try {
    await queryFulfilled;
  } catch {
    undo.forEach((u) => u());
  }
}

export const {
  useSignInMutation,
  useGetMfaStatusQuery,
  useGetMfaEnrolmentQuery,
  useVerifyMfaMutation,
  useGetMeQuery,
  useLazyGetMeQuery,
  useListStaffQuery,
  useResetStaffMfaMutation,
  useListStaffInvitesQuery,
  useInviteStaffMutation,
  useRevokeStaffInviteMutation,
  useChangeStaffRoleMutation,
  useGetTwoStepPolicyQuery,
  useSetTwoStepPolicyMutation,
  useLookupInviteQuery,
  useAcceptInviteMutation,
  useListAuditLogsQuery,
  useLazyListAuditLogsQuery,
  useListVerificationQuery,
  useGetVerificationQuery,
  useApproveWorkerMutation,
  useRejectWorkerMutation,
  useRequestDocumentMutation,
  useChasePoliceMutation,
  useUpdateChecksMutation,
} = hearthlyApi;
