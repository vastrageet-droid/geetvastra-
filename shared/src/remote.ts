import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { decode, encode, FORWARDED_HEADERS, type Reply } from "./wire";

/**
 * Calls the backend API from the store / admin servers (never from the browser).
 * Forwards the visitor's cookies and IP, then applies what the backend asked for: cookies to set,
 * a redirect, a 404, or pages to refresh. Errors come back as thrown errors, as before the split.
 *
 *   BACKEND_URL     where the API listens (default http://localhost:4000)
 *   BACKEND_SECRET  shared key; the API refuses calls without it
 */
const BASE = () => (process.env.BACKEND_URL ?? "http://localhost:4000").replace(/\/$/, "");

export function backendHeaders(extra: Record<string, string> = {}) {
  const secret = process.env.BACKEND_SECRET;
  if (!secret && process.env.NODE_ENV === "production") throw new Error("BACKEND_SECRET is not set");
  return { "x-gv-key": secret ?? "dev-only-backend-secret", ...extra };
}

type Fn = (...a: never[]) => unknown;

export async function remote<F extends Fn>(name: string, args: unknown[]): Promise<Awaited<ReturnType<F>>> {
  const [jar, h] = await Promise.all([cookies(), headers()]);
  const fwd: Record<string, string> = {};
  for (const k of FORWARDED_HEADERS) {
    const v = h.get(k);
    if (v) fwd[k] = v;
  }
  const body = JSON.stringify({ args: await encode(args), cookie: jar.getAll().map((c) => `${c.name}=${encodeURIComponent(c.value)}`).join("; "), headers: fwd });
  const res = await fetch(`${BASE()}/rpc/${name}`, {
    method: "POST",
    headers: backendHeaders({ "content-type": "application/json" }),
    body,
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Backend ${res.status} for ${name}: ${(await res.text()).slice(0, 200)}`);
  const reply = decode<Reply>(await res.text());

  // Cookies can only be written from a server action or route handler; reads during page rendering never set any.
  for (const c of reply.cookies) {
    try {
      jar.set(c.name, c.value, c.options);
    } catch {}
  }
  for (const p of reply.revalidate) {
    try {
      const [path, type] = p.split("|");
      revalidatePath(path, type as "layout" | "page" | undefined);
    } catch {}
  }
  if (reply.ok) return reply.value as Awaited<ReturnType<F>>;
  if ("redirect" in reply) redirect(reply.redirect);
  if ("notFound" in reply) notFound();
  throw new Error(reply.error);
}
