"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { staffRoleLabel } from "@/lib/access";
import { formatDateTime } from "@/lib/format";
import {
  apiErrorMessage,
  useAcceptInviteMutation,
  useLookupInviteQuery,
} from "@/store/api";
import { CardShell } from "../login/CardShell";

/** Same rule as hearthly-api (PASSWORD_MIN_LENGTH in modules/admin/staff.ts). */
export const PASSWORD_MIN_LENGTH = 12;

/** The invite token from `#token=...` (43 base64url characters), or null. */
export function tokenFromHash(hash: string): string | null {
  const token = new URLSearchParams(hash.replace(/^#/, "")).get("token");
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null;
}

const readHash = () => window.location.hash;
function onHashChange(cb: () => void) {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}

interface FieldErrors {
  full_name?: string;
  password?: string;
  confirm?: string;
}

export function validateAcceptForm(v: {
  full_name: string;
  password: string;
  confirm: string;
}): FieldErrors {
  const e: FieldErrors = {};
  if (!v.full_name.trim()) e.full_name = "Enter your name.";
  else if (v.full_name.trim().length > 120)
    e.full_name = "Use at most 120 characters.";
  if (v.password.length < PASSWORD_MIN_LENGTH)
    e.password = `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
  else if (v.password.length > 256) e.password = "Use at most 256 characters.";
  if (!e.password && v.confirm !== v.password)
    e.confirm = "The two passwords are not the same.";
  return e;
}

/**
 * Accepting a staff invite: shows who invited you and as what (POST
 * /admin/auth/invite/lookup), then sets your name and password (POST
 * /admin/auth/invite/accept). No session is created here: you sign in next, which also
 * asks you to set up an authenticator app.
 */
export function InviteForm() {
  // The fragment only exists in the browser: undefined while rendering on the server.
  const hash = useSyncExternalStore(onHashChange, readHash, () => null);
  const token = hash === null ? undefined : tokenFromHash(hash);

  const lookup = useLookupInviteQuery(token ?? "", { skip: !token });
  const [accept, { isLoading }] = useAcceptInviteMutation();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);

  if (done) {
    return (
      <CardShell step="Staff invite" title="Your account is ready">
        <p className="text-body-s">
          Sign in with <strong className="font-semibold">{done}</strong> and the
          password you chose. You will then set up an authenticator app for
          two-step sign-in.
        </p>
        <Link
          href="/login"
          className="inline-flex h-12 items-center justify-center rounded-control bg-ink px-5 font-semibold text-white"
        >
          Go to sign-in
        </Link>
      </CardShell>
    );
  }

  if (token === undefined || (token && lookup.isLoading)) {
    return (
      <CardShell step="Staff invite" title="Checking your invite">
        <p className="text-body-s text-text-muted" role="status">
          One moment…
        </p>
      </CardShell>
    );
  }

  if (!token || lookup.isError || !lookup.data) {
    return (
      <CardShell step="Staff invite" title="This invite cannot be used">
        <Banner tone="danger">
          {!token
            ? "This invite link is not complete. Open the link from your email again, or ask a super admin for a new invite."
            : apiErrorMessage(lookup.error)}
        </Banner>
        <Link
          href="/login"
          className="text-body-s font-semibold text-marigold-text underline"
        >
          Already have an account? Sign in
        </Link>
      </CardShell>
    );
  }

  const invite = lookup.data;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isLoading || !token) return;
    const form = new FormData(e.currentTarget);
    const values = {
      full_name: String(form.get("full_name") ?? ""),
      password: String(form.get("password") ?? ""),
      confirm: String(form.get("confirm") ?? ""),
    };
    const found = validateAcceptForm(values);
    setErrors(found);
    setSubmitError(null);
    if (Object.keys(found).length > 0) {
      setShakeKey((k) => k + 1);
      return;
    }
    try {
      const res = await accept({
        token,
        full_name: values.full_name.trim(),
        password: values.password,
      }).unwrap();
      // The link has done its job: take the token out of the address bar and history.
      window.history.replaceState(null, "", window.location.pathname);
      setDone(res.email);
    } catch (err) {
      setSubmitError(apiErrorMessage(err));
      setShakeKey((k) => k + 1);
    }
  }

  return (
    <CardShell
      step="Staff invite"
      title="Join Hearthly Admin"
      subtitle={`${invite.invited_by_name ?? "A super admin"} invited you as ${staffRoleLabel[invite.staff_role]}. The link works until ${formatDateTime(invite.expires_at)}.`}
      shakeKey={shakeKey}
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4.5" noValidate>
        {submitError && <Banner tone="danger">{submitError}</Banner>}
        <TextField
          label="Work email"
          name="email"
          type="email"
          autoComplete="username"
          value={invite.email}
          readOnly
          disabled
        />
        <TextField
          label="Your name"
          name="full_name"
          autoComplete="name"
          required
          error={errors.full_name}
        />
        <TextField
          label="Password"
          name="password"
          type="password"
          revealable
          autoComplete="new-password"
          required
          helper={`At least ${PASSWORD_MIN_LENGTH} characters.`}
          error={errors.password}
        />
        <TextField
          label="Password again"
          name="confirm"
          type="password"
          revealable
          autoComplete="new-password"
          required
          error={errors.confirm}
        />
        <Button type="submit" size="form" loading={isLoading}>
          {isLoading ? "Creating your account" : "Create account"}
        </Button>
        <p className="text-small text-text-muted">
          Next, you sign in and set up an authenticator app. Staff accounts
          always need the two-step code.
        </p>
      </form>
    </CardShell>
  );
}
