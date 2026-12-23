import bcrypt from "bcryptjs";
import { createHash, randomInt } from "node:crypto";
import { and, eq, inArray, ne, or } from "drizzle-orm";
import { cookies } from "~/http/next";
import { redirect } from "~/http/next";
import { z } from "zod";
import { createSession, destroySession, getUser, isStaff, revokeSessions, signShort, verifyShort } from "~/lib/auth";
import { blocked, clientIp, hit, reset, TOO_MANY } from "~/lib/ratelimit";
import { getDb, schema as s } from "@gv/db";
import { normalizePhone, otpMode } from "@gv/shared/otp";
import { verifyFirebaseIdToken } from "~/lib/firebase";
import { getSettings } from "~/lib/store";

export type FormState = { error?: string; ok?: string } | undefined;
export type OtpResult = { error?: string; ok?: boolean; needsProfile?: boolean; staff?: boolean };

/** Only same-site paths: blocks //evil.com, /\evil.com and control characters (open redirect). */
const safeNext = (n: FormDataEntryValue | null, fallback: string) => {
  const v = typeof n === "string" ? n : "";
  return /^\/(?![\/\\])[^\s\\]*$/.test(v) && v.length < 300 ? v : fallback;
};
// a real bcrypt hash, compared when the email doesn't exist so both paths take the same time
const DUMMY_HASH = bcrypt.hashSync("no-such-account-" + Math.random(), 10);

/* ------------------------------------------------------------------ */
/* Phone OTP (customers)                                                */
/* ------------------------------------------------------------------ */
const OTP_COOKIE = "gv_otp";
const hashCode = (phone: string, code: string) => createHash("sha256").update(`${phone}:${code}:${process.env.AUTH_SECRET}`).digest("hex");

/** Dev mode only: issues a 6-digit code (returned so it can be shown on screen, since no SMS is sent). */
export async function sendDevOtp(rawPhone: string): Promise<{ error?: string; code?: string }> {
  if (otpMode() !== "dev") return { error: "Phone login uses Firebase on this site." };
  const phone = normalizePhone(rawPhone);
  if (!phone) return { error: "Enter a valid 10-digit Indian mobile number" };
  if (!hit(`otp-send:${phone}`, 5, 3600) || !hit(`otp-send-ip:${await clientIp()}`, 15, 3600)) return { error: TOO_MANY };
  const jar = await cookies();
  const prev = await verifyShort<{ p: string }>(jar.get(OTP_COOKIE)?.value);
  if (prev && prev.p === phone && Date.now() / 1000 - prev.iat < 30) return { error: "Please wait 30 seconds before asking for a new code" };
  const code = String(randomInt(100000, 1000000));
  jar.set(OTP_COOKIE, await signShort({ p: phone, h: hashCode(phone, code), n: 0 }, "5m"), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 300, secure: process.env.NODE_ENV === "production" });
  return { code };
}

export async function verifyDevOtp(rawPhone: string, code: string, wish: number[] = []): Promise<OtpResult> {
  if (otpMode() !== "dev") return { error: "Phone login uses Firebase on this site." };
  const phone = normalizePhone(rawPhone);
  const jar = await cookies();
  const c = await verifyShort<{ p: string; h: string; n: number }>(jar.get(OTP_COOKIE)?.value);
  if (!c || !phone || c.p !== phone) return { error: "This code has expired. Please request a new one." };
  // counted on the server too: the cookie's own counter could be replayed
  if (!hit(`otp-try:${phone}`, 8, 600)) {
    jar.delete(OTP_COOKIE);
    return { error: "Too many wrong attempts. Please wait 10 minutes and request a new code." };
  }
  if (c.n >= 5) {
    jar.delete(OTP_COOKIE);
    return { error: "Too many wrong attempts. Please request a new code." };
  }
  if (hashCode(phone, code.trim()) !== c.h) {
    const left = Math.max(0, 300 - Math.floor(Date.now() / 1000 - c.iat));
    jar.set(OTP_COOKIE, await signShort({ ...c, n: c.n + 1, iat: undefined, exp: undefined }, `${left}s`), { httpOnly: true, sameSite: "lax", path: "/", maxAge: left });
    return { error: "That code isn't right. Check the SMS and try again." };
  }
  jar.delete(OTP_COOKIE);
  reset(`otp-try:${phone}`);
  return finishPhoneLogin(phone, null, wish);
}

/** Firebase mode: the browser completed signInWithPhoneNumber and sends us its ID token. */
export async function loginWithFirebase(idToken: string, wish: number[] = []): Promise<OtpResult> {
  if (otpMode() !== "firebase") return { error: "Firebase phone login is not set up." };
  if (typeof idToken !== "string" || idToken.length > 4096) return { error: "Could not verify the code" };
  if (!hit(`fb-login:${await clientIp()}`, 20, 600)) return { error: TOO_MANY };
  try {
    const { uid, phone } = await verifyFirebaseIdToken(idToken);
    return finishPhoneLogin(phone, uid, wish);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not verify the code" };
  }
}

async function finishPhoneLogin(phone: string, uid: string | null, wish: number[]): Promise<OtpResult> {
  const db = await getDb();
  let u = await db.query.users.findFirst({ where: uid ? or(eq(s.users.firebaseUid, uid), eq(s.users.phone, phone)) : eq(s.users.phone, phone) });
  if (u?.blocked) return { error: "This account has been suspended. Please contact support." };
  if (!u) {
    [u] = await db.insert(s.users).values({ name: "", phone, phoneVerified: true, firebaseUid: uid }).returning();
    const { loyalty } = await getSettings();
    if (loyalty.enabled && loyalty.welcome > 0) await db.insert(s.loyalty).values({ userId: u.id, points: loyalty.welcome, reason: "welcome", note: "Welcome to GeetVastra" });
    const { notify, SITE } = await import("~/lib/notify");
    await notify({
      event: "welcome",
      phone,
      optional: true,
      subject: "Welcome to GeetVastra",
      text: `Welcome to GeetVastra! Your account is ready.${loyalty.enabled && loyalty.welcome > 0 ? ` We've added ${loyalty.welcome} welcome points (worth ₹${loyalty.welcome}) to use on your first order.` : ""} Explore the collection: ${SITE()}/shop`,
    });
  }
  await db
    .update(s.users)
    .set({ lastLoginAt: new Date(), phone, phoneVerified: true, ...(uid ? { firebaseUid: uid } : {}) })
    .where(eq(s.users.id, u.id));
  await mergeWishlist(u.id, wish);
  await createSession(u.id);
  return { ok: true, needsProfile: !u.name, staff: isStaff(u) };
}

/** Saves a guest's on-device wishlist into their account after they log in. */
async function mergeWishlist(userId: number, ids: number[]) {
  const clean = [...new Set(ids.filter((n) => Number.isInteger(n) && n > 0))].slice(0, 100);
  if (!clean.length) return;
  const db = await getDb();
  const real = await db.select({ id: s.products.id }).from(s.products).where(inArray(s.products.id, clean));
  if (real.length) await db.insert(s.wishlist).values(real.map((r) => ({ userId, productId: r.id }))).onConflictDoNothing();
}

/** After a first OTP login: "what should we call you?" */
export async function completeProfile(_: FormState, fd: FormData): Promise<FormState> {
  const u = await getUser();
  if (!u) return { error: "Please log in again" };
  const p = z
    .object({ name: z.string().trim().min(2, "Please enter your name").max(80), email: z.union([z.literal(""), z.email("Enter a valid email")]).default("") })
    .safeParse({ name: fd.get("name") ?? "", email: String(fd.get("email") ?? "").trim().toLowerCase() });
  if (!p.success) return { error: p.error.issues[0].message };
  const db = await getDb();
  if (p.data.email) {
    const taken = await db.query.users.findFirst({ where: and(eq(s.users.email, p.data.email), ne(s.users.id, u.id)) });
    if (taken) return { error: "That email is already used by another account" };
  }
  await db
    .update(s.users)
    .set({ name: p.data.name, ...(p.data.email ? { email: p.data.email } : {}) })
    .where(eq(s.users.id, u.id));
  return { ok: "Saved" };
}

/* ------------------------------------------------------------------ */
/* Email + password (staff and older accounts)                          */
/* ------------------------------------------------------------------ */
export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const password = String(fd.get("password") ?? "").slice(0, 200);
  const ip = await clientIp();
  // brute-force guard: 5 wrong passwords per account per 15 min, 20 per IP
  const acct = `login:${email}`;
  if (blocked(acct, 5) || blocked(`login-ip:${ip}`, 20)) return { error: "Too many wrong attempts. Please wait 15 minutes and try again." };
  const db = await getDb();
  const u = email ? await db.query.users.findFirst({ where: eq(s.users.email, email) }) : undefined;
  const ok = await bcrypt.compare(password, u?.passwordHash ?? DUMMY_HASH);
  if (!u?.passwordHash || !ok) {
    hit(acct, 5, 900);
    hit(`login-ip:${ip}`, 20, 900);
    if (u && isStaff(u)) await db.insert(s.auditLog).values({ userId: u.id, userName: u.name, action: "login_failed", entity: "staff", entityId: String(u.id), meta: { ip } });
    return { error: "Email or password is incorrect" };
  }
  reset(acct);
  if (u.blocked) return { error: "This account has been suspended. Please contact support." };
  // Staff and customers sign in on separate pages.
  const scope = fd.get("scope") === "staff" ? "staff" : "customer";
  if (scope === "staff" && !isStaff(u)) return { error: "This login is for GeetVastra staff only." };
  if (scope === "customer" && isStaff(u)) return { error: "Staff accounts sign in at /admin/login." };
  await db.update(s.users).set({ lastLoginAt: new Date() }).where(eq(s.users.id, u.id));
  if (isStaff(u)) await db.insert(s.auditLog).values({ userId: u.id, userName: u.name, action: "login", entity: "staff", entityId: String(u.id), meta: { ip } });
  await createSession(u.id);
  redirect(safeNext(fd.get("next"), isStaff(u) ? "/admin" : "/account"));
}

/** Local development only: sign in as the seeded demo customer without an OTP. */
export async function demoLogin(fd: FormData) {
  if (process.env.NODE_ENV === "production") return; // never on a live site
  const db = await getDb();
  const { DEMO_PHONE } = await import("@gv/db/extras");
  const u = await db.query.users.findFirst({ where: eq(s.users.phone, DEMO_PHONE) });
  if (!u || u.blocked) return;
  await db.update(s.users).set({ lastLoginAt: new Date() }).where(eq(s.users.id, u.id));
  await createSession(u.id);
  redirect(safeNext(fd.get("next"), "/account"));
}

export async function logout() {
  await destroySession();
  redirect("/");
}

/* ------------------------------------------------------------------ */
/* Account                                                              */
/* ------------------------------------------------------------------ */
export async function updateProfile(_: FormState, fd: FormData): Promise<FormState> {
  const r = await completeProfile(_, fd);
  return r?.ok ? { ok: "Profile saved" } : r;
}

export async function changePassword(_: FormState, fd: FormData): Promise<FormState> {
  const u = await getUser();
  if (!u) return { error: "Please log in again" };
  if (!u.passwordHash) return { error: "Your account signs in with a mobile OTP, so there is no password to change." };
  const current = String(fd.get("current") ?? "").slice(0, 200);
  const next = String(fd.get("next") ?? "").slice(0, 200);
  if (!hit(`pw-change:${u.id}`, 5, 900)) return { error: TOO_MANY };
  if (!(await bcrypt.compare(current, u.passwordHash))) return { error: "Current password is incorrect" };
  const weak = passwordProblem(next, u.email);
  if (weak) return { error: weak };
  const db = await getDb();
  await db.update(s.users).set({ passwordHash: await bcrypt.hash(next, 12) }).where(eq(s.users.id, u.id));
  // sign out every other device, then give this browser a fresh session
  await revokeSessions(u.id);
  await createSession(u.id);
  return { ok: "Password updated. Other devices have been signed out." };
}

/** Customer self-service deletion. Orders are kept for accounting but unlinked from the person. */
export async function deleteAccount(_: FormState, fd: FormData): Promise<FormState> {
  const u = await getUser();
  if (!u) return { error: "Please log in again" };
  if (isStaff(u)) return { error: "Staff accounts are removed by an admin." };
  if (String(fd.get("confirm") ?? "").trim().toUpperCase() !== "DELETE") return { error: 'Type DELETE to confirm' };
  const db = await getDb();
  await db.update(s.orders).set({ userId: null }).where(eq(s.orders.userId, u.id));
  await db.delete(s.users).where(eq(s.users.id, u.id));
  await destroySession();
  redirect("/?deleted=1");
}

/** Signs out every device, including this one. */
export async function logoutEverywhere() {
  const u = await getUser();
  if (u) await revokeSessions(u.id);
  await destroySession();
  redirect("/");
}

function passwordProblem(p: string, email?: string | null) {
  if (p.length < 10) return "Use at least 10 characters";
  if (!/[a-z]/i.test(p) || !/\d/.test(p)) return "Mix letters and numbers";
  if (email && p.toLowerCase().includes(email.split("@")[0].toLowerCase())) return "Don't use your email in the password";
  if (/^(password|qwerty|geetvastra|admin|12345)/i.test(p)) return "That password is too easy to guess";
  return null;
}
