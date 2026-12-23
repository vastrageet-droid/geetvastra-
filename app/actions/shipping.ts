"use server";

import { desc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireStaff, type SessionUser } from "@/lib/auth";
import { getDb, schema as s } from "@/lib/db";
import { advanceOrder } from "@/lib/fulfil";
import { razorpayOn, refundPayment } from "@/lib/razorpay";
import { cancelShipment, createShipment, delhiveryOn, orderStatusFor, trackAwb, trackUrl } from "@/lib/delhivery";
import { getSettings } from "@/lib/store";
import type { FormState } from "./auth";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

async function audit(u: SessionUser, action: string, entity: string, entityId?: string | number | null, meta?: Record<string, unknown>) {
  const db = await getDb();
  await db.insert(s.auditLog).values({ userId: u.id, userName: u.name, action, entity, entityId: entityId == null ? null : String(entityId), meta: meta ?? null });
}

async function loadOrder(number: string) {
  const db = await getDb();
  return db.query.orders.findFirst({ where: eq(s.orders.number, number), with: { items: { with: { product: true } } } });
}

const touch = (number: string) => {
  revalidatePath(`/admin/orders/${number}`);
  revalidatePath("/admin/orders");
  revalidatePath("/admin/shipments");
};

/** Book the order with Delhivery: creates the shipment (AWB), requests pickup and fetches the label. */
export async function shipWithDelhivery(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("orders");
  if (!delhiveryOn()) return { error: "Delhivery isn't connected. Add DELHIVERY_TOKEN to .env.local, or enter the AWB by hand." };
  const number = str(fd, "number");
  const o = await loadOrder(number);
  if (!o) return { error: "Order not found." };
  if (["cancelled", "returned", "delivered"].includes(o.status)) return { error: `This order is ${o.status}.` };
  if (o.status === "pending" && o.paymentMethod !== "cod") return { error: "Wait until the online payment is confirmed." };
  const db = await getDb();
  const live = await db.query.shipments.findFirst({ where: eq(s.shipments.orderId, o.id), orderBy: desc(s.shipments.id) });
  if (live && live.status !== "cancelled") return { error: "This order already has a shipment. Cancel it first to rebook." };

  const { shipping, store } = await getSettings();
  const weight = Math.max(200, Number(str(fd, "weight")) || o.items.reduce((a, i) => a + (i.product?.weightGrams ?? 800) * i.qty, 0));
  try {
    const r = await createShipment({
      number: o.number,
      address: o.address,
      items: o.items.map((i) => ({ name: i.name + (i.variant ? ` (${i.variant})` : ""), qty: i.qty, hsn: i.product?.hsn || "6204" })),
      cod: o.paymentMethod === "cod" && o.paymentStatus !== "paid",
      total: o.total,
      weightGrams: weight,
      box: { l: shipping.boxL, b: shipping.boxB, h: shipping.boxH },
      pickup: shipping.pickupName,
      express: o.shippingMethod === "express",
      gstin: store.gstin,
    });
    await db.insert(s.shipments).values({
      orderId: o.id,
      provider: "delhivery",
      courier: r.courier,
      awb: r.awb,
      trackingUrl: trackUrl(r.awb),
      labelUrl: r.labelUrl,
      weightGrams: weight,
      status: "manifested",
    });
    await advanceOrder(o.id, "packed", `Packed · ${r.courier} AWB ${r.awb}, pickup requested`, `${r.courier} ${r.awb}`);
    await audit(u, "ship", "order", number, { provider: "delhivery", awb: r.awb });
    touch(number);
    return { ok: `Booked with ${r.courier}. AWB ${r.awb}. Pickup requested.` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/** Record a shipment booked outside the site (any courier, India Post, local delivery). */
export async function shipManually(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("orders");
  const number = str(fd, "number");
  const courier = str(fd, "courier").slice(0, 60);
  const awb = str(fd, "awb").slice(0, 40);
  let url = str(fd, "trackingUrl").slice(0, 300);
  if (!courier) return { error: "Enter the courier name." };
  if (!awb) return { error: "Enter the AWB / tracking number." };
  if (url && !/^https:\/\//.test(url)) return { error: "The tracking link should start with https://" };
  const o = await loadOrder(number);
  if (!o) return { error: "Order not found." };
  if (["cancelled", "returned"].includes(o.status)) return { error: `This order is ${o.status}.` };
  if (o.status === "pending" && o.paymentMethod !== "cod") return { error: "Wait until the online payment is confirmed." };
  if (!url && /delhivery/i.test(courier)) url = trackUrl(awb);
  const db = await getDb();
  await db.insert(s.shipments).values({ orderId: o.id, provider: "manual", courier, awb, trackingUrl: url, weightGrams: Number(str(fd, "weight")) || 0, status: "in_transit" });
  await advanceOrder(o.id, "shipped", `Shipped with ${courier} · AWB ${awb}`, `${courier} ${awb}`);
  await audit(u, "ship", "order", number, { provider: "manual", courier, awb });
  touch(number);
  return { ok: "Marked as shipped and the customer was notified." };
}

/** Pull the latest status from Delhivery and move the order along. */
export async function refreshTracking(_: FormState, fd: FormData): Promise<FormState> {
  await requireStaff("orders");
  const id = Number(str(fd, "shipmentId"));
  const db = await getDb();
  const sh = await db.query.shipments.findFirst({ where: eq(s.shipments.id, id) });
  if (!sh || !sh.awb) return { error: "No AWB to track yet." };
  if (sh.provider !== "delhivery" || !delhiveryOn()) return { error: "Live tracking works for shipments booked with Delhivery from here. Use the order status for manual ones." };
  try {
    const t = await trackAwb(sh.awb);
    await db
      .update(s.shipments)
      .set({ status: t.status ? t.status.toLowerCase().replace(/\s+/g, "_") : sh.status, lastEvent: t.last ? `${t.last.activity} · ${t.last.location}` : sh.lastEvent, trackingUrl: t.url, updatedAt: new Date() })
      .where(eq(s.shipments.id, id));
    const to = orderStatusFor(t.status);
    if (to) await advanceOrder(sh.orderId, to, to === "delivered" ? "Delivered" : `In transit · ${t.status}`);
    const o = await db.query.orders.findFirst({ where: eq(s.orders.id, sh.orderId), columns: { number: true } });
    if (o) touch(o.number);
    return { ok: t.status ? `Courier status: ${t.status}` : "No update from the courier yet." };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function cancelShipmentAction(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("orders");
  const id = Number(str(fd, "shipmentId"));
  const db = await getDb();
  const sh = await db.query.shipments.findFirst({ where: eq(s.shipments.id, id) });
  if (!sh || sh.status === "cancelled") return { error: "Shipment not found." };
  if (sh.provider === "delhivery" && sh.awb && delhiveryOn()) {
    try {
      await cancelShipment(sh.awb);
    } catch (e) {
      return { error: (e as Error).message };
    }
  }
  await db.update(s.shipments).set({ status: "cancelled", updatedAt: new Date() }).where(eq(s.shipments.id, id));
  const o = await db.query.orders.findFirst({ where: eq(s.orders.id, sh.orderId), columns: { number: true } });
  await audit(u, "cancel_shipment", "order", o?.number ?? sh.orderId, { awb: sh.awb });
  if (o) touch(o.number);
  return { ok: "Shipment cancelled. You can book a new one." };
}

/** Refund an online (Razorpay) payment, fully or partly. */
export async function refundOrder(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("orders");
  const number = str(fd, "number");
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: eq(s.orders.number, number) });
  if (!o) return { error: "Order not found." };
  if (o.paymentStatus !== "paid") return { error: "Only paid orders can be refunded." };
  if (o.refundRef) return { error: `Already refunded (${o.refundRef}).` };
  const amount = Math.round(Number(str(fd, "amount")) || o.total);
  if (amount < 1 || amount > o.total) return { error: `Refund between ₹1 and ₹${o.total.toLocaleString("en-IN")}.` };
  let ref: string;
  if (o.paymentMethod === "online" && o.paymentRef && razorpayOn()) {
    try {
      ref = await refundPayment(o.paymentRef, amount, { order: o.number });
    } catch (e) {
      return { error: (e as Error).message };
    }
  } else {
    // COD / test-mode orders: refund is paid outside the site (UPI / bank); record the reference.
    ref = str(fd, "ref").slice(0, 60);
    if (!ref) return { error: o.paymentMethod === "cod" ? "Enter the UPI / bank reference for this COD refund." : "Test-mode order: enter a reference to record the refund." };
  }
  await db.transaction(async (tx) => {
    await tx.update(s.orders).set({ paymentStatus: amount >= o.total ? "refunded" : o.paymentStatus, refundRef: ref, updatedAt: new Date() }).where(eq(s.orders.id, o.id));
    await tx.insert(s.orderEvents).values({ orderId: o.id, status: o.status, note: `Refund of ₹${amount.toLocaleString("en-IN")} started (${ref}). It reaches the original payment method in 5–7 working days.` });
  });
  await audit(u, "refund", "order", number, { amount, ref });
  touch(number);
  return { ok: `Refund ${ref} for ₹${amount.toLocaleString("en-IN")} recorded.` };
}
