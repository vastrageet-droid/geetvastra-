import { can, getUser } from "~/lib/auth";
import { cloudStorage, signedUploadUrl } from "~/lib/storage";
import { badOrigin, newName, TYPES } from "~/lib/uploads";

/**
 * Large files (over Vercel's 4.5 MB request limit) go from the admin's browser straight to storage.
 * Replies { put, url }: PUT the file to `put`, then save `url`. `put` is null without cloud storage:
 * use /api/admin/upload instead. The bucket itself enforces file types and size.
 */
export async function POST(req: Request) {
  const u = await getUser();
  if (!can(u, "products") && !can(u, "homepage")) return Response.json({ error: "Not allowed" }, { status: 403 });
  if (badOrigin(req)) return Response.json({ error: "Bad origin" }, { status: 403 });
  const { type, size } = (await req.json().catch(() => ({}))) as { type?: string; size?: number };
  if (typeof type !== "string" || !Object.hasOwn(TYPES, type)) return Response.json({ error: "Use JPG, PNG, WebP, AVIF, MP4 or WebM" }, { status: 400 });
  const video = type.startsWith("video/");
  if (typeof size !== "number" || !(size > 0) || size > (video ? 40 : 6) * 1024 * 1024) return Response.json({ error: video ? "Max 40 MB per video" : "Max 6 MB per photo" }, { status: 400 });
  if (!cloudStorage()) return Response.json({ put: null });
  const name = newName(type);
  return Response.json({ put: await signedUploadUrl(name), url: `/uploads/${name}` });
}
