import { NextResponse, type NextRequest } from "next/server";
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  SESSION_MAX_HOURS,
  decodeToken,
  readSession,
  sessionSecondsLeft,
} from "@/lib/auth/session";

/**
 * Route gate (ADM-AUTH-01/02/03). No network calls: it only reads the session cookie
 * and the two-step level inside the token. Whether the person may use the console at
 * all is decided by hearthly-api (GET /admin/me); when the API says no, the app signs
 * the browser out (which clears these cookies), so this gate and the API never disagree
 * in a loop.
 *
 * - no session              -> /login
 * - session past its 12 h end -> cookies cleared, /login?error=session_limit
 * - two-step code pending   -> /login/verify (enrolment or challenge)
 * - signed in on /login*    -> / (which sends staff to their role's landing page)
 * - /invite                 -> always allowed (accepting a staff invite, no account yet)
 */
export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  // The invite link's page is for people without an account yet: always reachable, and it
  // never touches the session of whoever else may be signed in on this browser.
  if (path === "/invite" || path.startsWith("/invite/"))
    return NextResponse.next();
  const isVerify = path.startsWith("/login/verify");
  const isLogin = path.startsWith("/login") && !isVerify;

  const redirectTo = (pathname: string, clear = false, search = "") => {
    const url = request.nextUrl.clone();
    url.pathname = pathname;
    url.search = search;
    const res = NextResponse.redirect(url);
    if (clear) {
      res.cookies.delete(ACCESS_COOKIE);
      res.cookies.delete(REFRESH_COOKIE);
    }
    return res;
  };

  const session = readSession(request.cookies);
  const claims = decodeToken(session?.access_token);
  if (!session || !claims) {
    const stale =
      !!request.cookies.get(ACCESS_COOKIE) ||
      !!request.cookies.get(REFRESH_COOKIE);
    if (isLogin) {
      if (!stale) return NextResponse.next();
      const res = NextResponse.next();
      res.cookies.delete(ACCESS_COOKIE);
      res.cookies.delete(REFRESH_COOKIE);
      return res;
    }
    return redirectTo("/login", stale);
  }

  if (sessionSecondsLeft(session.access_token) === 0) {
    // The API refuses it too; clear it here so the person is not bounced around.
    if (isLogin) {
      const res = NextResponse.next();
      res.cookies.delete(ACCESS_COOKIE);
      res.cookies.delete(REFRESH_COOKIE);
      return res;
    }
    return redirectTo(
      "/login",
      true,
      `?error=session_limit&hours=${SESSION_MAX_HOURS}`,
    );
  }

  if (claims.aal !== "aal2") {
    // Password done, two-step code pending. /login stays reachable ("use another account").
    return isLogin || isVerify
      ? NextResponse.next()
      : redirectTo("/login/verify");
  }

  if (isLogin || isVerify) return redirectTo("/");
  return NextResponse.next();
}

export const config = {
  matcher: [
    // Everything except the BFF (it answers JSON, not redirects), Next assets and images.
    "/((?!bff/|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
