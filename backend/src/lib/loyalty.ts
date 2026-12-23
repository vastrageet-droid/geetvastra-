import { and, eq, sql } from "drizzle-orm";
import { getDb, schema as s, type DB } from "@gv/db";
import type { LoyaltySettings } from "@gv/shared/offers";
import { pointsFor } from "@gv/shared/offers";

export type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];
type Q = DB | Tx;
type Order = typeof s.orders.$inferSelect;

export async function pointsBalance(q: Q, userId: number) {
  const [r] = await q
    .select({ n: sql<number>`coalesce(sum(${s.loyalty.points}), 0)::int` })
    .from(s.loyalty)
    .where(eq(s.loyalty.userId, userId));
  return Number(r?.n ?? 0);
}

export async function myPoints(userId: number) {
  const db = await getDb();
  const [balance, history] = await Promise.all([
    pointsBalance(db, userId),
    db.select().from(s.loyalty).where(eq(s.loyalty.userId, userId)).orderBy(sql`${s.loyalty.createdAt} desc`).limit(20),
  ]);
  return { balance, history };
}

async function hasEntry(q: Q, orderId: number, reason: (typeof s.loyalty.$inferSelect)["reason"]) {
  const r = await q
    .select({ id: s.loyalty.id })
    .from(s.loyalty)
    .where(and(eq(s.loyalty.orderId, orderId), eq(s.loyalty.reason, reason)))
    .limit(1);
  return r.length > 0;
}

/** Credit points for a delivered order (once). The amount paid in money earns points; points and gift cards don't. */
export async function creditDelivered(q: Q, o: Order, l: LoyaltySettings) {
  if (!o.userId || (await hasEntry(q, o.id, "earned"))) return;
  const pts = pointsFor(o.total, l);
  if (pts > 0) await q.insert(s.loyalty).values({ userId: o.userId, points: pts, reason: "earned", orderId: o.id, note: `Order ${o.number}` });
}

/**
 * An order was cancelled, or refunded after a return: give back the points and gift-card value
 * the customer used on it, and take back points earned on it.
 */
export async function reverseOrderValue(q: Q, o: Order) {
  if (o.userId && o.pointsUsed > 0 && !(await hasEntry(q, o.id, "refund")))
    await q.insert(s.loyalty).values({ userId: o.userId, points: o.pointsUsed, reason: "refund", orderId: o.id, note: `Points returned · ${o.number}` });
  if (o.userId && (await hasEntry(q, o.id, "earned")) && !(await hasEntry(q, o.id, "reversed"))) {
    const [e] = await q
      .select({ p: s.loyalty.points })
      .from(s.loyalty)
      .where(and(eq(s.loyalty.orderId, o.id), eq(s.loyalty.reason, "earned")));
    if (e) await q.insert(s.loyalty).values({ userId: o.userId, points: -e.p, reason: "reversed", orderId: o.id, note: `Earned points reversed · ${o.number}` });
  }
  if (o.giftCardCode && o.giftCardAmount > 0) {
    // Mark the order so the balance is restored only once.
    const done = await q
      .update(s.orders)
      .set({ giftCardAmount: 0 })
      .where(and(eq(s.orders.id, o.id), sql`${s.orders.giftCardAmount} > 0`))
      .returning({ id: s.orders.id });
    if (done.length)
      await q
        .update(s.giftCards)
        .set({ balance: sql`${s.giftCards.balance} + ${o.giftCardAmount}` })
        .where(eq(s.giftCards.code, o.giftCardCode));
  }
}
