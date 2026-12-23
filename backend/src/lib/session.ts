import type { Permission } from "@gv/shared/permissions";
import { getUser as fullUser, requireStaff as fullStaff, requireUser as fullUserOr, type SessionUser } from "./auth";

/**
 * The signed-in user as the store and admin apps see it: no password hash, Firebase id or
 * session version ever leaves the API.
 */
export type PublicUser = Omit<SessionUser, "passwordHash" | "firebaseUid" | "sessionVersion"> & { hasPassword: boolean };

export function publicUser(u: SessionUser): PublicUser {
  const { passwordHash, firebaseUid: _f, sessionVersion: _v, ...rest } = u;
  return { ...rest, hasPassword: !!passwordHash };
}

export async function getUser(): Promise<PublicUser | null> {
  const u = await fullUser();
  return u ? publicUser(u) : null;
}

export async function requireUser(next = "/account"): Promise<PublicUser> {
  return publicUser(await fullUserOr(next));
}

export async function requireStaff(perm?: Permission): Promise<PublicUser> {
  return publicUser(await fullStaff(perm));
}
