import { timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb, schema as s } from "@/lib/db";
import { advanceOrder } from "@/lib/fulfil";
import { orderStatusFor } from "@/lib/delhivery";

/**
 * Delhivery status push webhook. Ask your Delhivery account manager to enable push updates to
 * https://<your-site>/api/courier/webhook with header x-api-key = DELHIVERY_WEBHOOK_TOKEN.
 * Payload: { Shipment: { AWB, Status: { Status, StatusLocation, Instructions } } }
 */
export async function POST(req: Request) {
  const want = process.env.DELHIVERY_WEBHOOK_TOKEN ?? "";
  const got = req.headers.get("x-api-key") ?? "";
  if (!want || want.length !== got.length || !timingSafeEqual(Buffer.from(want), Buffer.from(got))) return new Response("unauthorised", { status: 401 });

  const b = (await req.json().catch(() => ({}))) as { Shipment?: { AWB?: string | number; Status?: { Status?: string; StatusLocation?: string; Instructions?: string } } };
  const awb = String(b.Shipment?.AWB ?? "").trim();
  const st = b.Shipment?.Status;
  const status = String(st?.Status ?? "").trim();
  if (!awb || !status) return Response.json({ ok: true });

  const db = await getDb();
  const sh = await db.query.shipments.findFirst({ where: eq(s.shipments.awb, awb) });
  if (!sh) return Response.json({ ok: true });
  await db
    .update(s.shipments)
    .set({ status: status.toLowerCase().replace(/\s+/g, "_"), lastEvent: `${st?.Instructions || status}${st?.StatusLocation ? " · " + st.StatusLocation : ""}`, updatedAt: new Date() })
    .where(eq(s.shipments.id, sh.id));
  const to = orderStatusFor(status);
  if (to) await advanceOrder(sh.orderId, to, to === "delivered" ? "Delivered" : `In transit · ${status}`);
  return Response.json({ ok: true });
}
