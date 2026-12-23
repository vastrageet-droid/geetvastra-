import path from "node:path";
import { loadEnvConfig } from "@next/env";
import type { NextConfig } from "next";

// Local development: one .env.local at the repo root serves every app. (On Vercel / a VPS, set real env vars.)
const ROOT = path.resolve(process.cwd(), "..");
loadEnvConfig(ROOT, process.env.NODE_ENV !== "production");

/** Where the admin app runs. The store forwards /admin to it, so both share one domain and one login cookie. */
const ADMIN_ORIGIN = (process.env.ADMIN_ORIGIN ?? "http://localhost:3002").replace(/\/$/, "");
const SITE_HOST = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "").host;
  } catch {
    return "";
  }
})();

/** Headers sent with every response (pages, APIs, files). The CSP itself is set per request in proxy.ts. */
const security = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: 'camera=(), microphone=(), geolocation=(), usb=(), payment=(self "https://checkout.razorpay.com" "https://api.razorpay.com")' },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
  ...(process.env.NODE_ENV === "production" ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }] : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // the monorepo root, so shared/ and the backend types are part of the build
  turbopack: { root: ROOT },
  outputFileTracingRoot: ROOT,
  // dev only: lets phones/laptops on the same Wi-Fi open the dev server by IP (e.g. http://192.168.0.183:3001)
  allowedDevOrigins: ["192.168.*.*"],
  experimental: {
    // Product photo / video uploads go through /api/admin/upload, so server actions only carry forms.
    serverActions: { bodySizeLimit: "2mb", allowedOrigins: SITE_HOST ? [SITE_HOST] : undefined },
  },
  async rewrites() {
    return {
      // the admin panel is its own app (multi-zone): same domain, separate deployment
      beforeFiles: [
        { source: "/admin", destination: `${ADMIN_ORIGIN}/admin` },
        { source: "/admin/:path*", destination: `${ADMIN_ORIGIN}/admin/:path*` },
        { source: "/admin-static/:path*", destination: `${ADMIN_ORIGIN}/admin-static/:path*` },
        { source: "/api/admin/:path*", destination: `${ADMIN_ORIGIN}/api/admin/:path*` },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async headers() {
    return [
      { source: "/:path*", headers: security },
      { source: "/frames/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=2592000, immutable" }] },
    ];
  },
};
export default nextConfig;
