import { createRemoteJWKSet, jwtVerify } from "jose";
import { normalizePhone } from "@gv/shared/otp";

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
