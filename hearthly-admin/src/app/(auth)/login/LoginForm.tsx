"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { formatTime } from "@/lib/format";
import { formatCountdown, useCountdown } from "@/lib/useCountdown";
import { useSignInMutation } from "@/store/api";
import { CardShell } from "./CardShell";
import { sessionNotice } from "./sessionNotice";
import { attemptsHint, toSignInError, type SignInError } from "./signInErrors";

/**
 * A01 step 1 (ADM-AUTH-01): POST /admin/auth/sign-in through RTK Query (lockout and
 * audit live in the API; the /bff route keeps the session in httpOnly cookies), then the
 * two-step code step.
 */
export function LoginForm() {
  const params = useSearchParams();
  const router = useRouter();
  const [signIn, { isLoading }] = useSignInMutation();
  const [handingOff, setHandingOff] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  // Errors from this form's own submits. Why the app signed you out (?error=) is read from
  // the URL on every render, so it is right however the page was reached.
  const [submitError, setSubmitError] = useState<SignInError>();
  const error = submitError;
  const notice = submitError ? null : sessionNotice(params);
  // Rate limit or lockout: Continue shows a live countdown and stays disabled until then.
  const waitSeconds = useCountdown(error?.lockedUntil);
  const isLocked = error?.code === "ACCOUNT_LOCKED";
  const wrong = error?.code === "INVALID_CREDENTIALS";
  const busy = isLoading || handingOff;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    if (!email || !password) {
      setSubmitError({
        code: "VALIDATION_FAILED",
        message: "Enter your email and password.",
      });
      setShakeKey((k) => k + 1);
      return;
    }
    try {
      await signIn({ email, password }).unwrap();
    } catch (err) {
      const next = toSignInError(err);
      setSubmitError(next);
      if (next.code !== "NOT_ADMIN") setShakeKey((k) => k + 1);
      return;
    }
    // The /bff route stored the session in httpOnly cookies. Step 2: the two-step code
    // (the verify page asks the API whether to enrol an authenticator or challenge it).
    setSubmitError(undefined);
    setHandingOff(true);
    router.replace("/login/verify");
  }

  return (
    <CardShell step="Step 1 of 2" title="Sign in" shakeKey={shakeKey}>
      <form onSubmit={onSubmit} className="flex flex-col gap-4.5" noValidate>
        {isLocked && (
          <Banner tone="danger">
            <strong className="font-semibold">Account locked.</strong>{" "}
            {error?.message}
            {error?.lockedUntil &&
              ` Try again after ${formatTime(error.lockedUntil)} IST.`}
          </Banner>
        )}
        {error && !isLocked && !wrong && (
          <Banner tone="danger">{error.message}</Banner>
        )}
        {notice && (
          <Banner tone={notice.tone}>
            <strong className="font-semibold">{notice.title}.</strong>{" "}
            {notice.body}
          </Banner>
        )}
        <TextField
          label="Work email"
          name="email"
          type="email"
          autoComplete="username"
          required
          disabled={handingOff}
        />
        <TextField
          label="Password"
          name="password"
          type="password"
          revealable
          autoComplete="current-password"
          required
          disabled={handingOff}
          error={
            wrong
              ? `${error?.message}${attemptsHint(error?.attemptsLeft)}`
              : null
          }
        />
        <Button
          type="submit"
          size="form"
          loading={busy}
          disabled={waitSeconds > 0}
        >
          {busy
            ? "Signing in"
            : waitSeconds > 0
              ? `Try again in ${formatCountdown(waitSeconds)}`
              : "Continue"}
        </Button>
        <p className="text-small text-text-muted">
          Accounts are created by an admin. After 5 wrong tries, sign-in is
          locked for 15 minutes.
        </p>
      </form>
    </CardShell>
  );
}
