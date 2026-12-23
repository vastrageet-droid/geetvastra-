import { eq } from "drizzle-orm";
import { getDb, schema as s } from "@gv/db";
import { creditDelivered } from "./loyalty";
import { notify, orderStatusNotice } from "./notify";
import { getSettings } from "./store";

const RANK: Record<string, number> = { pending: 0, confirmed: 1, packed: 2, shipped: 3, delivered: 4 };

/**
 * Moves an order forward to shipped / delivered (never backwards, never out of cancelled/returned),
 * records the timeline event and tells the customer. Used by shipment actions and the courier webhook.
 */
export async function advanceOrder(orderId: number, to: "packed" | "shipped" | "delivered", note: string | null, tracking?: string | null) {
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: eq(s.orders.id, orderId) });
  if (!o || !(o.status in RANK) || RANK[o.status] >= RANK[to]) {
    if (o && tracking && tracking !== o.tracking) await db.update(s.orders).set({ tracking, updatedAt: new Date() }).where(eq(s.orders.id, orderId));
    return false;
  }
  const loyalty = to === "delivered" ? (await getSettings()).loyalty : null;
  await db.transaction(async (tx) => {
    await tx
      .update(s.orders)
      .set({ status: to, tracking: tracking ?? o.tracking, updatedAt: new Date(), ...(to === "delivered" && o.paymentMethod === "cod" ? { paymentStatus: "paid" as const } : {}) })
      .where(eq(s.orders.id, orderId));
    await tx.insert(s.orderEvents).values({ orderId, status: to, note });
    if (loyalty) await creditDelivered(tx, o, loyalty);
  });
  const n = orderStatusNotice({ ...o, tracking: tracking ?? o.tracking }, to);
  if (n) await notify(n);
  return true;
}
