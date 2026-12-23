import { and, eq, ne, sql } from "drizzle-orm";
import { getDb, schema as s } from "@gv/db";
import { notify, orderPlacedNotice, staffOrderAlert } from "./notify";

/** Marks an order paid once. Used by the checkout callback and the Razorpay webhook. */
export async function markOrderPaid(gatewayOrderId: string, paymentId: string, via: string) {
  const db = await getDb();
  const done = await db
    .update(s.orders)
    .set({ paymentStatus: "paid", paymentRef: paymentId, status: sql`case when ${s.orders.status} = 'pending' then 'confirmed' else ${s.orders.status} end`, updatedAt: new Date() })
    .where(and(eq(s.orders.gatewayOrderId, gatewayOrderId), ne(s.orders.paymentStatus, "paid")))
    .returning();
  const o = done[0];
  if (!o) return null;
  await db.insert(s.orderEvents).values({ orderId: o.id, status: o.status, note: `Payment received · Razorpay ${paymentId} (${via})` });
  await notify(orderPlacedNotice(o, true));
  const items = await db.select().from(s.orderItems).where(eq(s.orderItems.orderId, o.id));
  await staffOrderAlert({ ...o, items });
  return o;
}


type Card = typeof s.giftCards.$inferSelect;

export function giftCardNotice(g: Card, from: string) {
  const isMail = g.recipientContact.includes("@");
  return {
    event: "gift_card",
    phone: isMail ? null : g.recipientContact,
    email: isMail ? g.recipientContact : null,
    subject: `${from} sent you a GeetVastra gift card`,
    text: `Hi ${g.recipientName || "there"}, ${from} has sent you a GeetVastra gift card worth ₹${g.initial.toLocaleString("en-IN")}.${g.message ? ` "${g.message}"` : ""} Your code: ${g.code}. Use it at checkout on ${(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3001").replace(/\/$/, "")}.`,
  };
}

/** Activates a paid gift card once and sends it to the recipient. */
export async function activateGiftCard(where: { gatewayOrderId: string } | { id: number }, fromName: string) {
  const db = await getDb();
  const cond = "id" in where ? eq(s.giftCards.id, where.id) : eq(s.giftCards.gatewayOrderId, where.gatewayOrderId);
  const [g] = await db
    .update(s.giftCards)
    .set({ status: "active" })
    .where(and(cond, eq(s.giftCards.status, "unpaid")))
    .returning();
  if (g?.recipientContact) await notify(giftCardNotice(g, fromName));
  return g ?? null;
}
