import { AsyncLocalStorage } from "node:async_hooks";
import type { CookieOptions, SetCookie } from "@gv/shared/wire";

/**
 * The business logic was written against Next.js helpers (cookies(), headers(), redirect(),
 * after(), revalidatePath(), cache()). Inside the backend those calls land here instead: each
 * request runs inside a context holding the caller's cookies and headers, and records what the
 * code asked for (cookies to set, a redirect, paths to refresh, work to run after replying).
 * The store / admin apps then apply those to the browser.
 */
export type Ctx = {
  cookies: Map<string, string>;
  headers: Headers;
  setCookies: SetCookie[];
  after: (() => unknown)[];
  revalidate: Set<string>;
  memo: Map<unknown, Map<string, unknown>>;
};

export const als = new AsyncLocalStorage<Ctx>();

export function newCtx(cookieHeader: string | null | undefined, headers: Headers): Ctx {
  const cookies = new Map<string, string>();
  for (const part of (cookieHeader ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i < 1) continue;
    const k = part.slice(0, i).trim();
    let v = part.slice(i + 1).trim();
    try {
      v = decodeURIComponent(v);
    } catch {}
    if (k) cookies.set(k, v);
  }
  return { cookies, headers, setCookies: [], after: [], revalidate: new Set(), memo: new Map() };
}

function ctx(): Ctx {
  const c = als.getStore();
  if (!c) throw new Error("Called outside a backend request");
  return c;
}

/* ---------- next/headers ---------- */
type CookieArg = string | ({ name: string; value: string } & CookieOptions);

export async function cookies() {
  const c = ctx();
  return {
    get(name: string) {
      const value = c.cookies.get(name);
      return value === undefined ? undefined : { name, value };
    },
    getAll() {
      return [...c.cookies].map(([name, value]) => ({ name, value }));
    },
    has(name: string) {
      return c.cookies.has(name);
    },
    set(a: CookieArg, value?: string, options: CookieOptions = {}) {
      const o = typeof a === "string" ? { name: a, value: value ?? "", options } : (({ name, value: v, ...rest }) => ({ name, value: v, options: rest }))(a);
      c.cookies.set(o.name, o.value);
      c.setCookies.push(o);
    },
    delete(name: string) {
      c.cookies.delete(name);
      c.setCookies.push({ name, value: "", options: { path: "/", maxAge: 0 } });
    },
  };
}

export async function headers() {
  return ctx().headers;
}

/* ---------- next/navigation ---------- */
export class RedirectSignal extends Error {
  constructor(public url: string) {
    super("NEXT_REDIRECT " + url);
  }
}
export class NotFoundSignal extends Error {
  constructor() {
    super("NEXT_NOT_FOUND");
  }
}

export function redirect(url: string): never {
  throw new RedirectSignal(url);
}
export function notFound(): never {
  throw new NotFoundSignal();
}

/* ---------- next/server, next/cache ---------- */
/** Runs once the reply has been sent (e.g. sending WhatsApp / email). */
export function after(task: (() => unknown) | Promise<unknown>) {
  ctx().after.push(typeof task === "function" ? task : () => task);
}

export async function connection() {}

/** The calling app refreshes these paths after the call. */
export function revalidatePath(path: string, type?: "layout" | "page") {
  ctx().revalidate.add(type ? `${path}|${type}` : path);
}

/* ---------- react ---------- */
/** Per-request memo, like React's cache(): the same call in one request hits the database once. */
export function cache<A extends unknown[], R>(fn: (...a: A) => R): (...a: A) => R {
  return (...a: A) => {
    const c = als.getStore();
    if (!c) return fn(...a);
    let m = c.memo.get(fn);
    if (!m) c.memo.set(fn, (m = new Map()));
    const key = JSON.stringify(a);
    if (!m.has(key)) m.set(key, fn(...a));
    return m.get(key) as R;
  };
}
