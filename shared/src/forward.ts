import { ipFrom } from "./ratelimit";
import { backendHeaders } from "./remote";

const BASE = () => (process.env.BACKEND_URL ?? "http://localhost:4000").replace(/\/$/, "");

/** Response headers worth passing back to the browser. */
const KEEP = ["content-type", "content-disposition", "cache-control", "etag", "last-modified", "retry-after", "location", "x-content-type-options"];

/**
 * Passes an API request (webhooks, uploads, search, CSV exports) through to the backend unchanged:
 * same method, path, query, body and cookies, plus the visitor's IP. Set-Cookie comes back too.
 */
export async function forward(req: Request, path = new URL(req.url).pathname) {
  const url = new URL(req.url);
  const h = new Headers(backendHeaders());
  for (const k of ["content-type", "cookie", "user-agent", "referer", "accept", "x-razorpay-signature", "x-api-key", "authorization", "range", "if-none-match"]) {
    const v = req.headers.get(k);
    if (v) h.set(k, v);
  }
  // the visitor's address, for the API's rate limits (proxies in between rewrite the usual headers)
  h.set("x-gv-ip", ipFrom(req.headers));
  const origin = req.headers.get("origin");
  if (origin) h.set("x-gv-origin", origin);
  h.set("x-gv-host", req.headers.get("x-forwarded-host") || req.headers.get("host") || url.host);

  const body = req.method === "GET" || req.method === "HEAD" ? undefined : await req.arrayBuffer();
  const res = await fetch(BASE() + path + url.search, { method: req.method, headers: h, body, redirect: "manual", cache: "no-store" });

  const out = new Headers();
  for (const k of KEEP) {
    const v = res.headers.get(k);
    if (v) out.set(k, v);
  }
  for (const c of res.headers.getSetCookie()) out.append("set-cookie", c);
  return new Response(res.body, { status: res.status, headers: out });
}
