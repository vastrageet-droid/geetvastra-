import "./env";
import { waitUntil } from "@vercel/functions";
import express, { type Request as XReq, type Response as XRes } from "express";
import { decode, encode, type Reply, type SetCookie } from "@gv/shared/wire";
import { als, newCtx, NotFoundSignal, RedirectSignal, type Ctx } from "./http/next";
import { resolve } from "./registry";
import * as adminUpload from "./routes/admin-upload";
import * as adminUploadUrl from "./routes/admin-upload-url";
import * as courierWebhook from "./routes/courier-webhook";
import * as exportInventory from "./routes/export-inventory";
import * as exportOrders from "./routes/export-orders";
import * as exportProducts from "./routes/export-products";
import * as products from "./routes/products";
import * as razorpayWebhook from "./routes/razorpay-webhook";
import * as returnPhoto from "./routes/return-photo";
import * as search from "./routes/search";
import * as track from "./routes/track";
import * as uploads from "./routes/uploads";

/**
 * GeetVastra API. Only the store and admin servers talk to it (with BACKEND_SECRET); browsers
 * never do. It owns the database, uploads and every integration (Razorpay, Delhivery, messages).
 *
 *   POST /rpc/<module>.<function>   server actions and page data, e.g. /rpc/actions/store.placeOrder
 *   /api/..., /uploads/..., /admin/.../export   webhooks, file uploads and downloads, CSV exports
 *   GET  /health
 *
 * server.ts listens on a port (local, VPS); vercel.ts exports the same app as a Vercel function.
 */
const prod = process.env.NODE_ENV === "production";
const SECRET = process.env.BACKEND_SECRET ?? (prod ? "" : "dev-only-backend-secret");
if (!SECRET) throw new Error("BACKEND_SECRET must be set in production");

export const app = express();
app.disable("x-powered-by");
app.set("trust proxy", true);

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

// every other request must come from our own store / admin servers
app.use((req, res, next) => {
  const got = req.get("x-gv-key") ?? "";
  if (got.length !== SECRET.length || !timingSafe(got, SECRET)) return void res.status(401).json({ error: "unauthorised" });
  next();
});

/* ---------- RPC: server actions and page data ---------- */
// names contain a slash (actions/store.placeOrder), so the path is matched with a regex
app.post(/^\/rpc\/(.+)$/, express.json({ limit: "30mb" }), async (req: XReq, res: XRes) => {
  const name = decodeURIComponent(req.path.slice("/rpc/".length));
  const fn = resolve(name);
  if (!fn) return void res.status(404).json({ error: `Unknown call ${name}` });
  const body = req.body as { args?: string; cookie?: string; headers?: Record<string, string> };
  const headers = new Headers(Object.entries(body.headers ?? {}).filter(([, v]) => typeof v === "string"));
  const ctx = newCtx(body.cookie, headers);
  const reply = await als.run(ctx, async (): Promise<Reply> => {
    const base = () => ({ cookies: ctx.setCookies, revalidate: [...ctx.revalidate] });
    try {
      const args = body.args ? decode<unknown[]>(body.args) : [];
      const value = await fn(...(Array.isArray(args) ? args : []));
      return { ok: true, value, ...base() };
    } catch (e) {
      if (e instanceof RedirectSignal) return { ok: false, redirect: e.url, ...base() };
      if (e instanceof NotFoundSignal) return { ok: false, notFound: true, ...base() };
      console.error(`[rpc ${name}]`, e);
      return { ok: false, error: e instanceof Error ? e.message : String(e), ...base() };
    }
  });
  const out = await encode(reply);
  runAfter(ctx);
  res.type("application/json").send(out);
});

/* ---------- web routes (written as fetch-style handlers) ---------- */
type Handler = (req: Request, ctx: { params: Promise<Record<string, string>> }) => Promise<Response> | Response;
const raw = express.raw({ type: () => true, limit: "60mb" });

function web(handler: Handler) {
  return async (req: XReq, res: XRes) => {
    const request = toWebRequest(req);
    const ctx = newCtx(req.get("cookie"), request.headers);
    let response: Response;
    try {
      response = await als.run(ctx, () => handler(request, { params: Promise.resolve(req.params as Record<string, string>) }));
    } catch (e) {
      if (e instanceof RedirectSignal) response = new Response(null, { status: 307, headers: { location: e.url } });
      else if (e instanceof NotFoundSignal) response = new Response("Not found", { status: 404 });
      else {
        console.error(`[${req.method} ${req.path}]`, e);
        response = Response.json({ error: "Something went wrong" }, { status: 500 });
      }
    }
    res.status(response.status);
    response.headers.forEach((v, k) => {
      if (k !== "set-cookie") res.append(k, v);
    });
    for (const c of response.headers.getSetCookie()) res.append("set-cookie", c);
    for (const c of ctx.setCookies) res.append("set-cookie", serializeCookie(c));
    const out = Buffer.from(await response.arrayBuffer());
    runAfter(ctx);
    res.end(out);
  };
}

/** Headers that describe the hop from the store / admin server (or a proxy in between), not the visitor. */
const HOP = new Set(["x-gv-key", "x-gv-ip", "host", "content-length", "x-real-ip", "x-forwarded-for", "cf-connecting-ip", "connection"]);

function toWebRequest(req: XReq): Request {
  const h = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (v == null || HOP.has(k)) continue;
    if (Array.isArray(v)) v.forEach((x) => h.append(k, x));
    else h.set(k, v);
  }
  // the store / admin server passes on the visitor's IP, host and origin (rate limits, upload origin checks)
  const ip = req.get("x-gv-ip");
  if (ip) h.set("x-real-ip", ip);
  // the store / admin server passes on the browser's host and origin
  const host = req.get("x-gv-host") ?? req.get("host") ?? "localhost";
  h.set("host", host);
  const origin = req.get("x-gv-origin");
  if (origin) h.set("origin", origin);
  const body = req.method === "GET" || req.method === "HEAD" || !Buffer.isBuffer(req.body) || !req.body.length ? undefined : new Uint8Array(req.body);
  return new Request(`http://${host}${req.originalUrl}`, { method: req.method, headers: h, body });
}

app.post("/api/razorpay/webhook", raw, web(razorpayWebhook.POST));
app.post("/api/courier/webhook", raw, web(courierWebhook.POST));
app.post("/api/returns/photo", raw, web(returnPhoto.POST));
app.post("/api/admin/upload", raw, web(adminUpload.POST));
app.post("/api/admin/upload-url", raw, web(adminUploadUrl.POST));
app.post("/api/track", raw, web(track.POST));
app.get("/api/search", web(search.GET));
app.get("/api/products", web(products.GET));
app.get("/uploads/:file", web(uploads.GET as Handler));
app.get("/admin/inventory/export", web(exportInventory.GET));
app.get("/admin/orders/export", web(exportOrders.GET));
app.get("/admin/products/export", web(exportProducts.GET));

app.use((_req, res) => {
  res.status(404).json({ error: "Not found" });
});

/* ---------- helpers ---------- */
/** Work queued with after() (WhatsApp, email). waitUntil keeps a Vercel function alive for it; elsewhere it does nothing. */
function runAfter(ctx: Ctx) {
  if (!ctx.after.length) return;
  waitUntil(
    als.run(ctx, async () => {
      for (const t of ctx.after) {
        try {
          await t();
        } catch (e) {
          console.error("[after]", e);
        }
      }
    }),
  );
}

function serializeCookie({ name, value, options: o }: SetCookie) {
  const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${o.path ?? "/"}`];
  if (o.maxAge != null) parts.push(`Max-Age=${Math.floor(o.maxAge)}`);
  if (o.expires) parts.push(`Expires=${new Date(o.expires).toUTCString()}`);
  if (o.domain) parts.push(`Domain=${o.domain}`);
  if (o.httpOnly) parts.push("HttpOnly");
  if (o.secure) parts.push("Secure");
  if (o.sameSite) parts.push(`SameSite=${o.sameSite[0].toUpperCase()}${o.sameSite.slice(1)}`);
  return parts.join("; ");
}

function timingSafe(a: string, b: string) {
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
