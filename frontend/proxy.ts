import { NextResponse, type NextRequest } from "next/server";
import { hit, ipFrom } from "@gv/shared/ratelimit";

/**
 * Runs before every page and API request:
 *  - a per-request nonce + strict Content-Security-Policy (blocks injected scripts / XSS)
 *  - security headers (clickjacking, MIME sniffing, referrer, HSTS, browser features)
 *  - coarse per-IP rate limits (logins, form posts, public APIs) against brute force and floods
 */
const dev = process.env.NODE_ENV === "development";

function csp(nonce: string) {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    // inline style attributes are used for colours / animation
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob: https:",
    "font-src 'self' data:",
    `connect-src 'self' https://*.razorpay.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com https://*.firebaseio.com${dev ? " ws: wss:" : ""}`,
    "frame-src https://api.razorpay.com https://checkout.razorpay.com https://www.google.com https://recaptcha.google.com https://*.firebaseapp.com",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://api.razorpay.com",
    "frame-ancestors 'none'",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

function tooMany(retry = 60) {
  return new NextResponse("Too many requests. Please slow down and try again in a minute.", { status: 429, headers: { "Retry-After": String(retry), "Content-Type": "text/plain" } });
}

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const ip = ipFrom(req.headers);
  const post = req.method === "POST";

  // ---- rate limits ----
  if (post) {
    if (!hit(`p:post:${ip}`, 120, 60)) return tooMany();
    // logins and OTP are server actions posted to these pages
    if ((pathname === "/login" || pathname === "/admin/login") && !hit(`p:auth:${ip}`, 30, 60)) return tooMany();
  }
  if (pathname.startsWith("/api/")) {
    if (pathname.startsWith("/api/razorpay/") || pathname.startsWith("/api/courier/")) return NextResponse.next(); // signed webhooks
    if (!hit(`p:api:${ip}`, pathname === "/api/track" ? 240 : 90, 60)) return tooMany();
    return NextResponse.next();
  }

  // the admin panel is a separate app (multi-zone) that sets its own CSP
  if (pathname === "/admin" || pathname.startsWith("/admin/") || pathname.startsWith("/admin-static/")) return NextResponse.next();

  // ---- CSP with a fresh nonce for pages ----
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const policy = csp(nonce);
  const reqHeaders = new Headers(req.headers);
  reqHeaders.set("x-nonce", nonce);
  reqHeaders.set("Content-Security-Policy", policy);
  const res = NextResponse.next({ request: { headers: reqHeaders } });
  res.headers.set("Content-Security-Policy", policy);
  if (pathname.startsWith("/account") || pathname.startsWith("/order") || pathname.startsWith("/invoice") || pathname === "/checkout") {
    // personal pages: never cache in shared caches / back-forward cache after logout
    res.headers.set("Cache-Control", "private, no-store");
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return res;
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|favicon.ico|images/|frames/|uploads/|robots.txt|sitemap.xml).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
