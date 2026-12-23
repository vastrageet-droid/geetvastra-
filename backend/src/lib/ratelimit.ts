import { headers } from "~/http/next";

import { hit, ipFrom } from "@gv/shared/ratelimit";

export { blocked, hit, ipFrom, reset } from "@gv/shared/ratelimit";

export async function clientIp() {
  return ipFrom(await headers());
}

/** One-liner for server actions: `if (await limited("review", 5, 600)) return { error: TOO_MANY };` */
export async function limited(bucket: string, limit: number, windowSec: number, extra = "") {
  return !hit(`${bucket}:${await clientIp()}:${extra}`, limit, windowSec);
}

export const TOO_MANY = "Too many attempts. Please wait a few minutes and try again.";
