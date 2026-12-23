/**
 * How values travel between the store / admin apps and the backend.
 * Plain JSON loses Dates, Infinity, Maps, Sets, BigInts and files, so those are tagged as
 * { "$t": kind, "v": value } on the way out and rebuilt on the way in. Server actions receive
 * FormData (sometimes with files), so FormData is carried too.
 */
type Tagged = { $t: "d" | "n" | "m" | "s" | "b" | "u" | "fd" | "f" | "o"; v: unknown };

const isTagged = (x: unknown): x is Tagged => !!x && typeof x === "object" && !Array.isArray(x) && "$t" in x && "v" in x && Object.keys(x).length === 2;

type FileWire = { name: string; type: string; data: string };
type FormWire = [string, string | { $t: "f"; v: FileWire }][];

const toBase64 = (b: Uint8Array) => Buffer.from(b).toString("base64");
const fromBase64 = (s: string) => new Uint8Array(Buffer.from(s, "base64"));

/** FormData (with files) is converted before JSON, since reading files is async. */
async function prepare(v: unknown, mine: WeakSet<object>): Promise<unknown> {
  if (typeof FormData !== "undefined" && v instanceof FormData) {
    const out: FormWire = [];
    for (const [k, x] of v.entries()) {
      if (typeof x === "string") out.push([k, x]);
      else {
        const file = { $t: "f" as const, v: { name: x.name, type: x.type, data: toBase64(new Uint8Array(await x.arrayBuffer())) } };
        mine.add(file);
        out.push([k, file]);
      }
    }
    const form = { $t: "fd", v: out };
    mine.add(form);
    return form;
  }
  return v;
}

export async function encode(value: unknown): Promise<string> {
  const mine = new WeakSet<object>();
  const ready = Array.isArray(value) ? await Promise.all(value.map((x) => prepare(x, mine))) : await prepare(value, mine);
  return JSON.stringify(ready, function (this: Record<string, unknown>, key, v) {
    const raw = this[key];
    if (raw instanceof Date) return { $t: "d", v: Number.isNaN(raw.getTime()) ? null : raw.toISOString() };
    if (typeof raw === "number" && !Number.isFinite(raw)) return { $t: "n", v: String(raw) };
    if (typeof raw === "bigint") return { $t: "b", v: raw.toString() };
    if (raw === undefined && Array.isArray(this)) return { $t: "u", v: 0 };
    if (raw instanceof Map) return { $t: "m", v: [...raw.entries()] };
    if (raw instanceof Set) return { $t: "s", v: [...raw.values()] };
    // a real object that happens to look like a tag is wrapped so it survives unchanged
    // stored as [key, value] pairs: the reviver works bottom-up and would otherwise unwrap it first
    if (isTagged(raw) && !mine.has(raw)) return { $t: "o", v: Object.entries(raw) };
    return v;
  });
}

export function decode<T = unknown>(text: string): T {
  return JSON.parse(text, (_key, v) => {
    if (!isTagged(v)) return v;
    switch (v.$t) {
      case "d":
        return v.v === null ? new Date(NaN) : new Date(v.v as string);
      case "n":
        return Number(v.v);
      case "b":
        return BigInt(v.v as string);
      case "u":
        return undefined;
      case "m":
        return new Map(v.v as [unknown, unknown][]);
      case "s":
        return new Set(v.v as unknown[]);
      case "o":
        return Object.fromEntries(v.v as [string, unknown][]);
      case "f": {
        const f = v.v as FileWire;
        return new File([fromBase64(f.data)], f.name, { type: f.type });
      }
      case "fd": {
        const fd = new FormData();
        for (const [k, x] of v.v as [string, string | File][]) fd.append(k, x);
        return fd;
      }
    }
  }) as T;
}

/** What the backend sends back for every call. */
export type Reply =
  | { ok: true; value: unknown; cookies: SetCookie[]; revalidate: string[] }
  | { ok: false; redirect: string; cookies: SetCookie[]; revalidate: string[] }
  | { ok: false; notFound: true; cookies: SetCookie[]; revalidate: string[] }
  | { ok: false; error: string; cookies: SetCookie[]; revalidate: string[] };

export type CookieOptions = { httpOnly?: boolean; secure?: boolean; sameSite?: "lax" | "strict" | "none"; path?: string; maxAge?: number; expires?: Date; domain?: string };
export type SetCookie = { name: string; value: string; options: CookieOptions };

/** Request headers the backend may need (client IP for rate limits, user agent for analytics). */
export const FORWARDED_HEADERS = ["x-forwarded-for", "x-real-ip", "cf-connecting-ip", "user-agent", "referer", "accept-language", "origin", "host", "x-forwarded-proto", "x-forwarded-host"] as const;
