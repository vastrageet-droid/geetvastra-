import { createRemoteJWKSet, jwtVerify } from "jose";

/**
 * How customers sign in with their mobile number.
 * - "firebase": Firebase Phone Auth (real SMS). Needs the NEXT_PUBLIC_FIREBASE_* keys.
 * - "dev":      no SMS provider; the code is shown on screen. Only outside production (or with DEV_OTP=1).
 * - "off":      production without Firebase keys — phone login is unavailable.
 */
export type OtpMode = "firebase" | "dev" | "off";

export function otpMode(): OtpMode {
  if (process.env.NEXT_PUBLIC_FIREBASE_API_KEY && process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID && process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN) return "firebase";
  if (process.env.NODE_ENV !== "production" || process.env.DEV_OTP === "1") return "dev";
  return "off";
}

/** Normalises an Indian mobile number to E.164 (+91XXXXXXXXXX), or null if it isn't one. */
export function normalizePhone(input: string): string | null {
  const d = input.replace(/\D/g, "");
  const ten = d.length === 10 ? d : d.length === 12 && d.startsWith("91") ? d.slice(2) : d.length === 11 && d.startsWith("0") ? d.slice(1) : "";
  return /^[6-9]\d{9}$/.test(ten) ? "+91" + ten : null;
}

export const prettyPhone = (e164: string | null | undefined) => (e164 ? e164.replace(/^\+91(\d{5})(\d{5})$/, "+91 $1 $2") : "");

/** Display name for a customer who may not have told us their name yet. */
export const displayName = (u: { name: string; phone?: string | null; email?: string | null }) => u.name || prettyPhone(u.phone) || u.email || "Customer";

// Google's public keys for Firebase Auth ID tokens (cached by jose).
const JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));

/** Verifies a Firebase ID token without the Admin SDK and returns its uid and verified phone number. */
export async function verifyFirebaseIdToken(token: string): Promise<{ uid: string; phone: string }> {
  const project = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!project) throw new Error("Firebase is not configured");
  const { payload } = await jwtVerify(token, JWKS, { issuer: `https://securetoken.google.com/${project}`, audience: project, algorithms: ["RS256"] });
  const uid = payload.sub;
  const phone = typeof payload.phone_number === "string" ? normalizePhone(payload.phone_number) : null;
  if (!uid || !phone) throw new Error("This sign-in didn't include a verified Indian mobile number");
  if (typeof payload.auth_time === "number" && Date.now() / 1000 - payload.auth_time > 10 * 60) throw new Error("This code has expired. Please request a new one.");
  return { uid, phone };
}
