import type { NextConfig } from "next";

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
  // dev only: lets phones/laptops on the same Wi-Fi open the dev server by IP (e.g. http://192.168.0.183:3001)
  allowedDevOrigins: ["192.168.*.*"],
  serverExternalPackages: ["@electric-sql/pglite"],
  // Product photo / video uploads go through /api/admin/upload, so server actions only carry forms.
  experimental: { serverActions: { bodySizeLimit: "2mb" } },
  async headers() {
    return [
      { source: "/:path*", headers: security },
      { source: "/frames/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=2592000, immutable" }] },
    ];
  },
};
export default nextConfig;
