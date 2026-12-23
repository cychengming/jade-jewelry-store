import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  verifyAdminSession,
} from "@/lib/admin-session";

function applySecurityHeaders(response: NextResponse, isAdmin: boolean) {
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()"
  );

  if (isAdmin) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    response.headers.set(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, private"
    );
  }
  return response;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAdminPath = pathname.startsWith("/admin");
  const isAdminApiPath = pathname.startsWith("/api/admin");

  if (!isAdminPath && !isAdminApiPath) {
    return applySecurityHeaders(NextResponse.next(), false);
  }

  // 1. Subdomain / Host Isolation in Production:
  // When ADMIN_ALLOWED_HOSTS is set (e.g. "studio.yuexiatelier.com"),
  // requests to /admin or /api/admin on the public storefront domain receive 404 Not Found.
  const allowedHostsRaw = process.env.ADMIN_ALLOWED_HOSTS?.trim();
  if (allowedHostsRaw) {
    const allowedHosts = allowedHostsRaw
      .split(",")
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean);
    const requestHost = (
      request.headers.get("host") || request.nextUrl.host
    )
      .split(":")[0]
      .toLowerCase();

    if (allowedHosts.length > 0 && !allowedHosts.includes(requestHost)) {
      return applySecurityHeaders(
        new NextResponse("Not Found", { status: 404 }),
        true
      );
    }
  }

  // 2. Basic CSRF Origin check for state-changing /api/admin/** calls
  if (
    isAdminApiPath &&
    request.method !== "GET" &&
    request.method !== "HEAD" &&
    request.method !== "OPTIONS"
  ) {
    const origin = request.headers.get("origin");
    const host =
      request.headers.get("x-forwarded-host") || request.headers.get("host");
    if (origin && host) {
      try {
        const originHost = new URL(origin).host;
        const allowedHosts = host
          .split(",")
          .map((h) => h.trim())
          .filter(Boolean);
        if (!allowedHosts.includes(originHost)) {
          return applySecurityHeaders(
            NextResponse.json({ error: "Forbidden origin" }, { status: 403 }),
            true
          );
        }
      } catch {
        return applySecurityHeaders(
          NextResponse.json({ error: "Invalid origin" }, { status: 403 }),
          true
        );
      }
    }
  }

  // 3. Allow auth endpoints & the login page itself without an existing session cookie
  if (
    pathname === "/admin/login" ||
    pathname === "/api/admin/auth/login" ||
    pathname === "/api/admin/auth/logout"
  ) {
    return applySecurityHeaders(NextResponse.next(), true);
  }

  // 4. Verify HMAC-SHA256 signed HttpOnly session cookie + expiration
  const sessionCookie = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  const session = await verifyAdminSession(sessionCookie);
  if (!session) {
    if (isAdminApiPath) {
      return applySecurityHeaders(
        NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
        true
      );
    }
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/admin/login";
    loginUrl.searchParams.set("next", pathname);
    const redirect = NextResponse.redirect(loginUrl);
    if (sessionCookie) {
      // Clear forged/expired cookie
      redirect.cookies.set(ADMIN_SESSION_COOKIE, "", {
        httpOnly: true,
        path: "/",
        maxAge: 0,
      });
    }
    return applySecurityHeaders(redirect, true);
  }

  return applySecurityHeaders(NextResponse.next(), true);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|images/).*)",
  ],
};
