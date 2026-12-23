import { can, getUser } from "@/lib/auth";
import { saveUpload, sniff, TYPES } from "@/lib/uploads";

/** Photo / video upload (staff with the "products" or "homepage" permission). Files are kept in .data/uploads and served from /uploads/<name>. */
export async function POST(req: Request) {
  const u = await getUser();
  if (!can(u, "products") && !can(u, "homepage")) return Response.json({ error: "Not allowed" }, { status: 403 });
  // only from our own admin pages (blocks cross-site form posts)
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return Response.json({ error: "Bad origin" }, { status: 403 });
  const fd = await req.formData();
  const file = fd.get("file");
  if (!(file instanceof File)) return Response.json({ error: "No file" }, { status: 400 });
  const ext = TYPES[file.type];
  if (!ext) return Response.json({ error: "Use JPG, PNG, WebP, AVIF, MP4 or WebM" }, { status: 400 });
  const video = file.type.startsWith("video/");
  if (file.size > (video ? 40 : 6) * 1024 * 1024) return Response.json({ error: video ? "Max 40 MB per video" : "Max 6 MB per photo" }, { status: 400 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const real = sniff(bytes);
  // mp4 and avif share the "ftyp" box, so treat them as one family
  const same = real === file.type || (real === "video/mp4" && file.type === "image/avif") || (real === "image/avif" && file.type === "video/mp4");
  if (!real || !same) return Response.json({ error: "That file isn't a real JPG, PNG, WebP, AVIF, MP4 or WebM" }, { status: 400 });
  return Response.json({ url: await saveUpload(bytes, real) });
}
