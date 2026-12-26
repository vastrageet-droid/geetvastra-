/**
 * Supabase Storage, used for uploads when SUPABASE_URL and SUPABASE_SERVICE_KEY are set. Required on
 * Vercel (no permanent disk), and works the same from a VPS. Files keep their /uploads/<name> address;
 * the API redirects that to the bucket's public URL. The service key never leaves the API.
 */
const BUCKET = "uploads";
const base = () => (process.env.SUPABASE_URL ?? "").replace(/\/$/, "") + "/storage/v1";
export const cloudStorage = () => !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY);

async function call(path: string, init: RequestInit) {
  const key = process.env.SUPABASE_SERVICE_KEY!;
  const headers = new Headers(init.headers);
  headers.set("apikey", key);
  headers.set("authorization", `Bearer ${key}`);
  return fetch(base() + path, { ...init, headers });
}

let bucket: Promise<void> | undefined;
/** Creates the public bucket on first use, limited to our file types and 40 MB. */
function ensureBucket() {
  return (bucket ??= (async () => {
    if ((await call(`/bucket/${BUCKET}`, { method: "GET" })).ok) return;
    const r = await call("/bucket", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        id: BUCKET,
        name: BUCKET,
        public: true,
        file_size_limit: 40 * 1024 * 1024,
        allowed_mime_types: ["image/jpeg", "image/png", "image/webp", "image/avif", "video/mp4", "video/webm"],
      }),
    });
    const text = r.ok ? "" : await r.text();
    if (!r.ok && !/already exists|duplicate/i.test(text)) throw new Error(`Supabase Storage bucket: ${r.status} ${text.slice(0, 200)}`);
  })().catch((e) => {
    bucket = undefined;
    throw e;
  }));
}

export async function putObject(name: string, bytes: Uint8Array, type: string) {
  await ensureBucket();
  const r = await call(`/object/${BUCKET}/${name}`, {
    method: "POST",
    headers: { "content-type": type, "cache-control": "max-age=31536000" },
    body: new Uint8Array(bytes),
  });
  if (!r.ok) throw new Error(`Supabase Storage upload: ${r.status} ${(await r.text()).slice(0, 200)}`);
}

/** A one-time address the browser can PUT one file to (for files over Vercel's 4.5 MB request limit). */
export async function signedUploadUrl(name: string) {
  await ensureBucket();
  const r = await call(`/object/upload/sign/${BUCKET}/${name}`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  if (!r.ok) throw new Error(`Supabase Storage sign: ${r.status} ${(await r.text()).slice(0, 200)}`);
  const { url } = (await r.json()) as { url: string };
  return base() + url;
}

export const publicUrl = (name: string) => `${base()}/object/public/${BUCKET}/${name}`;
