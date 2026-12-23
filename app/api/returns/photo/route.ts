import { getUser } from "@/lib/auth";
import { limited } from "@/lib/ratelimit";
import { saveUpload, sniff } from "@/lib/uploads";

const IMAGES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

/** Photo for a return request (signed-in customers only, images up to 6 MB, 12 an hour). */
export async function POST(req: Request) {
  const u = await getUser();
  if (!u) return Response.json({ error: "Please log in" }, { status: 401 });
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return Response.json({ error: "Bad origin" }, { status: 403 });
  if (await limited("return-photo", 12, 3600, String(u.id))) return Response.json({ error: "Too many photos. Try again later." }, { status: 429 });
  const file = (await req.formData()).get("file");
  if (!(file instanceof File)) return Response.json({ error: "No file" }, { status: 400 });
  if (file.size > 6 * 1024 * 1024) return Response.json({ error: "Max 6 MB per photo" }, { status: 400 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const real = sniff(bytes);
  if (!real || !IMAGES.includes(real)) return Response.json({ error: "Use a JPG, PNG or WebP photo" }, { status: 400 });
  return Response.json({ url: await saveUpload(bytes, real, "r-") });
}
