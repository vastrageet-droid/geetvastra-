import path from "node:path";
import { loadEnvConfig } from "@next/env";
import type { NextConfig } from "next";

// Local development: one .env.local at the repo root serves every app. (On Vercel / a VPS, set real env vars.)
const ROOT = path.resolve(process.cwd(), "..");
loadEnvConfig(ROOT, process.env.NODE_ENV !== "production");

const SITE_HOST = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "").host;
  } catch {
    return "";
  }
})();

/**
 * The admin panel is its own app, shown under /admin on the store's domain (Next.js multi-zones):
 * the store rewrites /admin/* and /admin-static/* here, so both share one domain and one login cookie.
 */
const nextConfig: NextConfig = {
  poweredByHeader: false,
  assetPrefix: "/admin-static",
  turbopack: { root: ROOT },
  outputFileTracingRoot: ROOT,
  allowedDevOrigins: ["192.168.*.*"],
  experimental: {
    // the browser posts admin forms to the store's domain, which forwards them here
    serverActions: { bodySizeLimit: "2mb", allowedOrigins: ["localhost:3001", ...(SITE_HOST ? [SITE_HOST] : [])] },
  },
  async redirects() {
    return [{ source: "/", destination: "/admin", permanent: false }];
  },
  async headers() {
    return [
      {
        source: "/admin/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "private, no-store" },
        ],
      },
    ];
  },
};
export default nextConfig;
