/**
 * What the sign-in page says when the console signed someone out (?error=...). Each reason
 * gets its own explanation, so people know what happened and what to do next.
 */
export interface SessionNotice {
  tone: "info" | "danger" | "neutral";
  title: string;
  body: string;
}

export function sessionNotice(params: URLSearchParams): SessionNotice | null {
  const reason = params.get("error");
  const hoursParam = Number(params.get("hours"));
  const hours =
    Number.isFinite(hoursParam) && hoursParam > 0 && hoursParam <= 168
      ? hoursParam
      : null;

  switch (reason) {
    case "session_limit":
      return {
        tone: "info",
        title: "Your session has ended",
        body: hours
          ? `For security, admin sessions last ${hours} hours from sign-in, and yours reached that limit. Sign in again with your password and authenticator code to continue.`
          : "For security, admin sessions last a fixed time from sign-in, and yours reached that limit. Sign in again with your password and authenticator code to continue.",
      };
    case "session_revoked": {
      const because = params.get("because");
      if (because === "mfa_reset")
        return {
          tone: "info",
          title: "You were signed out on all devices",
          body: "A super admin reset your two-step sign-in, for example after a lost phone. Sign in again; you will be asked to set up your authenticator app.",
        };
      if (because === "role_changed")
        return {
          tone: "info",
          title: "Your role was changed",
          body: "A super admin changed your role, which signs you out on all devices. Sign in again to continue with your new access.",
        };
      if (because === "signed_out")
        return {
          tone: "info",
          title: "You signed out on another device",
          body: "Signing out ends your session everywhere, so this browser was signed out too. Sign in again to continue.",
        };
      return {
        tone: "info",
        title: "You were signed out on all devices",
        body: "An administrator ended your sessions. Sign in again to continue.",
      };
    }
    case "expired":
      return {
        tone: "info",
        title: "Your session is no longer valid",
        body: "It may have expired, or you signed out in another tab. Sign in again to continue.",
      };
    case "forbidden":
      return {
        tone: "danger",
        title: "No admin access",
        body: "This account does not have admin access any more. Ask a super admin if you need it.",
      };
    case "signed_out":
      return {
        tone: "neutral",
        title: "You signed out",
        body: "You have signed out of the admin console.",
      };
    default:
      return null;
  }
}
