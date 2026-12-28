"use client";

import { CircleCheck, QrCode } from "lucide-react";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { iconSizes } from "@/components/icons";
import { spring } from "@/components/motion/presets";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { OTP_WAVE_STEP_MS, OtpField } from "@/components/ui/OtpField";
import { Skeleton } from "@/components/ui/Skeleton";
import type { MfaEnrolment } from "@/lib/api/types";
import { formatTime } from "@/lib/format";
import { formatCountdown, useCountdown } from "@/lib/useCountdown";
import { useAppDispatch } from "@/store";
import {
  apiErrorMessage,
  hearthlyApi,
  isApiErrorData,
  useGetMfaEnrolmentQuery,
  useGetMfaStatusQuery,
  useLazyGetMeQuery,
  useVerifyMfaMutation,
} from "@/store/api";
import { sessionEnded } from "@/store/sessionSlice";
import { useToast } from "@/store/toast";
import { CardShell } from "../CardShell";

type Problem =
  | null
  | { kind: "wrong_code"; attemptsLeft?: number }
  | { kind: "locked"; lockedUntil?: string }
  | { kind: "rate_limited"; until: string }
  | { kind: "code_used" }
  | { kind: "other"; message: string };

/** Answers from GET /admin/me that end the session (the SessionWatcher takes over). */
const SESSION_ENDING = new Set([
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_ADMIN",
  "MFA_REQUIRED",
]);

/** How long the success wave plays before we navigate (6 boxes + settle). */
const WAVE_MS = 6 * OTP_WAVE_STEP_MS + 220;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * A01 step 2 (ADM-AUTH-02). Everything goes through hearthly-api:
 * - GET /admin/auth/mfa decides enrolment (first sign-in, QR) or challenge.
 * - POST /admin/auth/mfa/enrol is idempotent: reloading this page shows the same QR code
 *   and never creates another pending authenticator.
 * - POST /admin/auth/mfa/verify checks the code and audits it (ADM-AUTH-05). The two-step
 *   session is only issued after the audit entry is written, so an audit failure keeps
 *   the person out.
 */
export function VerifyForm() {
  const router = useRouter();
  const toast = useToast();
  const dispatch = useAppDispatch();
  // False once this page is left or hidden (Next keeps pages alive with Activity).
  const onPage = useRef(true);
  useEffect(() => {
    onPage.current = true;
    return () => {
      onPage.current = false;
    };
  }, []);
  const reduce = useReducedMotion();
  const status = useGetMfaStatusQuery();
  const needsEnrol = status.data?.enrolled === false;
  const enrolment = useGetMfaEnrolmentQuery(undefined, { skip: !needsEnrol });
  const [verify] = useVerifyMfaMutation();
  const [loadMe] = useLazyGetMeQuery();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const [problem, setProblem] = useState<Problem>(null);
  const [wrongCount, setWrongCount] = useState(0);
  // Lockout or rate limit: Verify shows a live countdown and stays disabled until then.
  const waitSeconds = useCountdown(
    problem?.kind === "locked"
      ? problem.lockedUntil
      : problem?.kind === "rate_limited"
        ? problem.until
        : undefined,
  );
  const locked = waitSeconds > 0;

  const loading = status.isLoading || (needsEnrol && enrolment.isLoading);
  const loadError = status.error ?? (needsEnrol ? enrolment.error : undefined);
  const ready = !!status.data && (!needsEnrol || !!enrolment.data);

  async function submit(value = code) {
    if (value.length !== 6 || busy || success || locked || !ready) return;
    setBusy(true);
    setProblem(null);
    let landing: string;
    try {
      landing = (await verify({ code: value }).unwrap()).landing;
    } catch (e) {
      setCode("");
      setBusy(false);
      const err = isApiErrorData(e) ? e : null;
      switch (err?.code) {
        case "MFA_INVALID_CODE":
          setWrongCount((n) => n + 1);
          setProblem({
            kind: "wrong_code",
            attemptsLeft:
              typeof err.details?.attempts_left === "number"
                ? err.details.attempts_left
                : undefined,
          });
          return;
        case "MFA_LOCKED":
          setWrongCount((n) => n + 1);
          setProblem({
            kind: "locked",
            lockedUntil:
              typeof err.details?.locked_until === "string"
                ? err.details.locked_until
                : undefined,
          });
          return;
        case "MFA_RATE_LIMITED":
        case "RATE_LIMITED":
          setProblem({
            kind: "rate_limited",
            until: new Date(
              Date.now() +
                (typeof err.details?.retry_after_s === "number"
                  ? Math.max(1, err.details.retry_after_s)
                  : 60) *
                  1000,
            ).toISOString(),
          });
          return;
        case "MFA_CODE_USED":
          // Not a wrong code: the same code was already accepted. Wait for the next one.
          setProblem({ kind: "code_used" });
          return;
        case "MFA_NOT_ENROLLED":
          // The pending set-up expired: fetch a fresh one.
          dispatch(hearthlyApi.util.invalidateTags(["Mfa"]));
          setProblem({ kind: "other", message: err.message });
          return;
        case "UNAUTHORIZED":
          dispatch(sessionEnded("expired"));
          return;
        case "NOT_ADMIN":
        case "FORBIDDEN":
          // Staff role removed between the password and the code step.
          dispatch(sessionEnded("forbidden"));
          return;
        default:
          setProblem({
            kind: "other",
            message: `Could not finish signing in. ${apiErrorMessage(e)}`,
          });
      }
      return;
    }

    // Code accepted and audited; the /bff route now holds the two-step session.
    setSuccess(true);
    const [meResult] = await Promise.all([
      loadMe(undefined, false)
        .unwrap()
        .then(
          (data) => ({ ok: true as const, data }),
          (error: unknown) => ({ ok: false as const, error }),
        ),
      reduce ? Promise.resolve() : wait(WAVE_MS),
    ]);
    // GET /admin/me can end the session (staff role removed in the meantime): the
    // SessionWatcher signs out and navigates; this page must not navigate anywhere. Same
    // if the person has already left this page.
    const ended =
      !meResult.ok &&
      isApiErrorData(meResult.error) &&
      SESSION_ENDING.has(meResult.error.code);
    if (ended || !onPage.current) return;
    const me = meResult.ok ? meResult.data : null;
    const first = me?.profile.full_name?.split(" ")[0];
    toast.success(first ? `Signed in. Welcome back, ${first}.` : "Signed in.");
    router.replace(me?.landing ?? landing);
  }

  const enrolling = needsEnrol;
  const title = enrolling
    ? "Set up your authenticator"
    : "Enter your 6-digit code";

  return (
    <CardShell
      step="Step 2 of 2"
      title={title}
      subtitle={
        enrolling
          ? "Scan the QR code with an authenticator app, then enter the code it shows."
          : "From the authenticator app on your phone"
      }
    >
      {loading && (
        <div role="status" aria-label="Loading" className="flex flex-col gap-3">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      )}
      {!loading && loadError && (
        <Banner
          tone="danger"
          onRetry={() => {
            void status.refetch();
            if (needsEnrol) void enrolment.refetch();
          }}
        >
          {apiErrorMessage(loadError)}
        </Banner>
      )}
      {!loading && !loadError && ready && (
        <form
          className="flex flex-col gap-4.5"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          {enrolling && enrolment.data && (
            <EnrolPanel enrolment={enrolment.data} />
          )}
          {problem?.kind === "wrong_code" && (
            <Banner tone="danger">
              <strong className="font-semibold">That code is not right.</strong>{" "}
              Check the code in your authenticator app and try again.
              {problem.attemptsLeft !== undefined &&
                ` ${problem.attemptsLeft} ${problem.attemptsLeft === 1 ? "try" : "tries"} left before two-step sign-in locks for 15 minutes.`}
            </Banner>
          )}
          {problem?.kind === "locked" && (
            <Banner tone="danger">
              <strong className="font-semibold">Too many wrong codes.</strong>{" "}
              Two-step sign-in is locked for 15 minutes
              {problem.lockedUntil
                ? `. Try again after ${formatTime(problem.lockedUntil)} IST.`
                : "."}
            </Banner>
          )}
          {problem?.kind === "rate_limited" && (
            <Banner tone="danger">
              <strong className="font-semibold">Too many tries.</strong> For
              security, code checks are paused; you can enter a code again when
              the timer on the button runs out.
            </Banner>
          )}
          {problem?.kind === "code_used" && (
            <Banner tone="info">
              <strong className="font-semibold">
                That code was already used.
              </strong>{" "}
              Wait for the next code in your authenticator app, then enter it.
            </Banner>
          )}
          {problem?.kind === "other" && (
            <Banner tone="danger">{problem.message}</Banner>
          )}
          <OtpField
            value={code}
            onChange={(v) => {
              setCode(v);
              if (problem?.kind === "wrong_code") setProblem(null);
              if (v.length === 6) void submit(v);
            }}
            invalid={problem?.kind === "wrong_code"}
            success={success}
            shakeKey={wrongCount}
            disabled={busy || locked}
            autoFocus
          />
          <AnimatePresence mode="wait" initial={false}>
            {success ? (
              <m.p
                key="ok"
                role="status"
                className="flex items-center gap-2 text-body-s font-semibold text-leaf-text"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={spring.enter}
              >
                <CircleCheck size={iconSizes.row} aria-hidden />
                Code accepted. Opening your console
              </m.p>
            ) : (
              <m.div key="verify" exit={{ opacity: 0 }}>
                {/* The only marigold button in admin (ADM-AUTH-02). */}
                <Button
                  type="submit"
                  variant="verify"
                  size="form"
                  className="w-full"
                  loading={busy}
                  disabled={code.length !== 6 || locked}
                >
                  {locked
                    ? `Try again in ${formatCountdown(waitSeconds)}`
                    : "Verify and sign in"}
                </Button>
              </m.div>
            )}
          </AnimatePresence>
          <p className="text-small text-text-muted">
            Lost your phone? Ask a super admin to reset two-step sign-in. Every
            sign-in is recorded in the audit log.
          </p>
        </form>
      )}
      <button
        type="button"
        disabled={success}
        onClick={() => dispatch(sessionEnded("signed_out"))}
        className="self-start text-small font-semibold text-marigold-text underline-offset-2 hover:underline disabled:opacity-60"
      >
        Not you? Sign in with another account
      </button>
    </CardShell>
  );
}

/** First sign-in: QR (or the setup key) for the authenticator app. */
function EnrolPanel({ enrolment }: { enrolment: MfaEnrolment }) {
  return (
    <m.div
      className="flex flex-col items-center gap-2 rounded-control bg-indigo-soft p-4"
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={spring.enter}
    >
      <m.div
        initial={{ opacity: 0, scale: 0.85, rotate: -4 }}
        animate={{ opacity: 1, scale: 1, rotate: 0 }}
        transition={{ ...spring.pop, delay: 0.08 }}
      >
        {enrolment.qr_code ? (
          // The API returns an SVG data URI; next/image adds nothing here.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={enrolment.qr_code}
            alt="QR code for your authenticator app"
            className="size-44 rounded-field bg-surface p-2"
          />
        ) : (
          // Demo mode (NEXT_PUBLIC_API_MOCK=1) has no real factor to encode.
          <div className="flex size-44 flex-col items-center justify-center gap-2 rounded-field bg-surface p-3 text-center text-small text-text-muted">
            <QrCode size={56} strokeWidth={1.5} aria-hidden />
            Demo mode: no QR code. Use the key below.
          </div>
        )}
      </m.div>
      <p className="text-caption text-text-muted">
        Can&apos;t scan? Enter this key:{" "}
        <code className="font-semibold break-all text-ink">
          {enrolment.secret}
        </code>
      </p>
    </m.div>
  );
}
