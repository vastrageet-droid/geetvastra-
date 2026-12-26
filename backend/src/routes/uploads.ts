import { readFile } from "node:fs/promises";
import path from "node:path";
import { cloudStorage, publicUrl } from "~/lib/storage";
import { UPLOAD_DIR as DIR } from "~/lib/uploads";

const MIME: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif", mp4: "video/mp4", webm: "video/webm" };

export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!/^[a-z0-9-]+\.(jpg|png|webp|avif|mp4|webm)$/.test(file)) return new Response("Not found", { status: 404 });
  if (cloudStorage()) return new Response(null, { status: 307, headers: { Location: publicUrl(file), "Cache-Control": "public, max-age=86400" } });
  try {
    const buf = await readFile(path.join(DIR, file));
    return new Response(new Uint8Array(buf), {
      headers: {
        "Content-Type": MIME[file.split(".").pop()!],
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Content-Disposition": "inline",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
