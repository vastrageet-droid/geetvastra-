import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { cloudStorage, putObject } from "./storage";

/** What the file's first bytes say it is: the browser's claimed type is not trusted. */
export function sniff(b: Uint8Array): string | null {
  const at = (o: number, s: string) => s.split("").every((c, i) => b[o + i] === c.charCodeAt(0));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && at(1, "PNG")) return "image/png";
  if (at(0, "RIFF") && at(8, "WEBP")) return "image/webp";
  if (at(4, "ftyp")) return at(8, "avif") || at(8, "avis") ? "image/avif" : "video/mp4";
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "video/webm";
  return null;
}

export const UPLOAD_DIR = path.join(process.cwd(), ".data", "uploads");
export const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif", "video/mp4": "mp4", "video/webm": "webm" };

export const newName = (type: string, prefix = "") => `${prefix}${Date.now().toString(36)}-${randomBytes(6).toString("hex")}.${TYPES[type]}`;

/** Uploads are only taken from our own pages. Behind the store's /admin rewrite the host can be the admin deployment's, so the site address counts too. */
export function badOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const host = URL.canParse(origin) ? new URL(origin).host : "";
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  return !host || (host !== req.headers.get("host") && host !== (URL.canParse(site) ? new URL(site).host : ""));
}

/** Stores verified bytes under a random name (Supabase Storage if set up, else local disk) and returns the public /uploads URL. */
export async function saveUpload(bytes: Uint8Array, type: string, prefix = "") {
  const name = newName(type, prefix);
  if (cloudStorage()) {
    await putObject(name, bytes, type);
    return `/uploads/${name}`;
  }
  if (process.env.VERCEL) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_KEY must be set: Vercel has no permanent disk for uploads");
  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(path.join(UPLOAD_DIR, name), bytes);
  return `/uploads/${name}`;
}

/** Only our own upload URLs are accepted back from forms. */
export const isUploadUrl = (u: string) => /^\/uploads\/[a-z0-9-]+\.(jpg|png|webp|avif)$/.test(u);
