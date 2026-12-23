import { headers } from "next/headers";

/**
 * Fixed-window rate limiter kept in server memory. Good for a single server (VPS / PM2 with one
 * instance). With several instances or serverless, swap the Map for Redis (e.g. Upstash) with
 * the same interface.
 */
type Hit = { n: number; reset: number };
const g = globalThis as unknown as { __gvRate?: Map<string, Hit> };
const store = (g.__gvRate ??= new Map());

let sweep = 0;
function clean(now: number) {
  if (now - sweep < 60_000) return;
  sweep = now;
  for (const [k, v] of store) if (v.reset <= now) store.delete(k);
}

/** Counts one hit for `key`; returns false once `limit` hits happen inside `windowSec`. */
export function hit(key: string, limit: number, windowSec: number): boolean {
  const now = Date.now();
  clean(now);
  const cur = store.get(key);
  if (!cur || cur.reset <= now) {
    store.set(key, { n: 1, reset: now + windowSec * 1000 });
    return true;
  }
  cur.n++;
  return cur.n <= limit;
}

/** Peek without counting (e.g. "is this login locked?"). */
export function blocked(key: string, limit: number): boolean {
  const cur = store.get(key);
  return !!cur && cur.reset > Date.now() && cur.n >= limit;
}

export function reset(key: string) {
  store.delete(key);
}

/** Best-effort client IP. Behind Nginx / Cloudflare, make sure they set X-Forwarded-For / CF-Connecting-IP. */
export function ipFrom(h: Headers): string {
  return (h.get("cf-connecting-ip") || h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0] || "local").trim().slice(0, 64);
}

export async function clientIp() {
  return ipFrom(await headers());
}

/** One-liner for server actions: `if (await limited("review", 5, 600)) return { error: TOO_MANY };` */
export async function limited(bucket: string, limit: number, windowSec: number, extra = "") {
  return !hit(`${bucket}:${await clientIp()}:${extra}`, limit, windowSec);
}

export const TOO_MANY = "Too many attempts. Please wait a few minutes and try again.";
