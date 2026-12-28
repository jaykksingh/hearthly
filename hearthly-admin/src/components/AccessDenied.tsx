import Link from "next/link";
import { Icon } from "@/components/icons";
import { buttonClass } from "@/components/ui/Button";
import { staffRoleLabel } from "@/lib/access";
import type { StaffRole } from "@/types";

/**
 * Shown in place of a page the staff role cannot use (ADM-AUTH-03): by the route guard,
 * and by pages whose API answers 403 FORBIDDEN.
 */
export function AccessDenied({
  role,
  landing,
}: {
  role: StaffRole;
  landing: string;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-panel border border-line bg-surface px-4 py-14 text-center"
    >
      <Icon name="private" size="tile" className="text-text-muted" />
      <h1 className="font-display text-section-title font-bold">
        You do not have access to this page
      </h1>
      <p className="max-w-md text-body text-text-muted">
        Your role ({staffRoleLabel[role]}) cannot use this part of the console.
        Ask a super admin if you need it.
      </p>
      <Link href={landing} className={buttonClass("primary", "main")}>
        Go to my home page
      </Link>
    </div>
  );
}

/** For a page: renders the access-denied message when an API error is 403 FORBIDDEN. */
export function isForbidden(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === "FORBIDDEN"
  );
}
