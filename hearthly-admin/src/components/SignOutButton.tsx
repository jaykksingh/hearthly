"use client";

import { cn } from "@/components/ui/cn";
import { useAppDispatch, useAppSelector } from "@/store";
import { sessionEnded } from "@/store/sessionSlice";

/**
 * Sign out: handled by the SessionWatcher like every other way of leaving the console
 * (API sign-out, audited and revoked; /bff clears the cookies; cached data dropped on
 * arrival at /login).
 */
export function SignOutButton({
  className,
  label = "Sign out",
}: {
  className?: string;
  label?: string;
}) {
  const dispatch = useAppDispatch();
  const leaving = useAppSelector((s) => s.session.ended !== null);
  return (
    <button
      type="button"
      disabled={leaving}
      onClick={() => dispatch(sessionEnded("signed_out"))}
      className={cn(
        "min-h-10 rounded-field border border-dark-surface px-3 text-body-s font-semibold text-white transition-colors duration-150 hover:bg-dark-surface/60 disabled:opacity-60",
        className,
      )}
    >
      {leaving ? "Signing out" : label}
    </button>
  );
}
