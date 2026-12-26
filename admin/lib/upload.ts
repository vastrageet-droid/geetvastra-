type Result = { url?: string; error?: string };

/** Vercel refuses request bodies over 4.5 MB, so bigger files go straight to storage. */
const DIRECT_OVER = 4 * 1024 * 1024;

/** Uploads one photo or video from the admin panel and returns its /uploads address. */
export async function uploadFile(f: File): Promise<Result> {
  try {
    if (f.size > DIRECT_OVER) {
      const r = await fetch("/api/admin/upload-url", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: f.type, size: f.size }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return { error: j.error ?? "Upload failed" };
      if (j.put) {
        const put = await fetch(j.put, { method: "PUT", headers: { "content-type": f.type, "cache-control": "max-age=31536000" }, body: f });
        return put.ok ? { url: j.url } : { error: "Upload failed. Please try again." };
      }
    }
    const fd = new FormData();
    fd.append("file", f);
    const r = await fetch("/api/admin/upload", { method: "POST", body: fd });
    const j = await r.json().catch(() => ({}));
    return r.ok && j.url ? { url: j.url } : { error: j.error ?? "Upload failed" };
  } catch {
    return { error: "Upload failed. Check your connection." };
  }
}
