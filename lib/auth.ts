import { createHmac, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb, schema } from "./db";
import { type Permission } from "./permissions";

const COOKIE = "gv_session";
const key = () => {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be set (32+ chars) in .env.local");
  return new TextEncoder().encode(s);
};

/** Staff sessions last 12 hours, customers 30 days. The session version lets us revoke every session at once. */
export async function createSession(userId: number) {
  const db = await getDb();
  const u = await db.query.users.findFirst({ where: eq(schema.users.id, userId), columns: { role: true, sessionVersion: true } });
  const staff = u?.role === "admin" || u?.role === "sub_admin";
  const ttl = staff ? 60 * 60 * 12 : 60 * 60 * 24 * 30;
  const token = await new SignJWT({ uid: userId, v: u?.sessionVersion ?? 0 }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(`${ttl}s`).sign(key());
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: ttl });
}

/** Signs the user out on every device (their existing cookies stop working). */
export async function revokeSessions(userId: number) {
  const db = await getDb();
  const { sql } = await import("drizzle-orm");
  await db.update(schema.users).set({ sessionVersion: sql`${schema.users.sessionVersion} + 1` }).where(eq(schema.users.id, userId));
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

export type SessionUser = typeof schema.users.$inferSelect;

/** Current user (fresh from the DB so role / block changes apply immediately). */
export const getUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    const db = await getDb();
    const u = await db.query.users.findFirst({ where: eq(schema.users.id, Number(payload.uid)) });
    if (!u || u.blocked || Number(payload.v ?? 0) !== u.sessionVersion) return null;
    return u;
  } catch {
    return null;
  }
});

export async function requireUser(next = "/account") {
  const u = await getUser();
  if (!u) redirect(`/login?next=${encodeURIComponent(next)}`);
  return u;
}

export const isStaff = (u: SessionUser | null) => !!u && (u.role === "admin" || u.role === "sub_admin");

export function can(u: SessionUser | null, perm: Permission) {
  if (!u) return false;
  if (u.role === "admin") return true;
  if (u.role !== "sub_admin") return false;
  if (perm === "staff" || perm === "settings") return false;
  return u.permissions.includes(perm);
}

/** Guard for admin pages and actions. */
export async function requireStaff(perm?: Permission) {
  const u = await getUser();
  if (!u || !isStaff(u)) redirect("/admin/login");
  if (perm && !can(u, perm)) redirect("/admin?denied=" + perm);
  return u;
}

/** Short-lived signed values (e.g. the dev OTP challenge), using the session secret. */
export async function signShort(payload: Record<string, unknown>, ttl: string) {
  return new SignJWT(payload).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(ttl).sign(key());
}
export async function verifyShort<T>(token: string | undefined): Promise<(T & { iat: number }) | null> {
  if (!token) return null;
  try {
    return (await jwtVerify(token, key(), { algorithms: ["HS256"] })).payload as T & { iat: number };
  } catch {
    return null;
  }
}

/** Short signature for values kept in plain cookies (e.g. the guest's recent order numbers). */
export function signValue(v: string) {
  const s = process.env.AUTH_SECRET ?? "";
  return createHmac("sha256", s).update("v1:" + v).digest("base64url").slice(0, 22);
}
export function checkSigned(v: string, sig: string) {
  const want = Buffer.from(signValue(v));
  const got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got);
}
/** Order numbers the browser has proven it placed (signed gv_orders cookie). */
export function ordersFromCookie(raw: string | undefined) {
  return (raw ?? "")
    .split(",")
    .map((e) => e.split("."))
    .filter(([n, sig]) => n && sig && checkSigned(n, sig))
    .map(([n]) => n);
}
