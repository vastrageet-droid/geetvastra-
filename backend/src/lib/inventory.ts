import { and, eq, sql } from "drizzle-orm";
import { schema as s, type DB } from "@gv/db";

export type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];
type Q = DB | Tx;
type P = Pick<typeof s.products.$inferSelect, "id" | "madeToOrder" | "stock" | "sizeStock">;
type Reason = (typeof s.stockMovements.$inferInsert)["reason"];

/** "Size M" → "M"; custom or one-size lines → "". */
export const sizeOf = (variant?: string | null) => /^Size (\S+)/.exec(variant ?? "")?.[1] ?? "";

/** Ready-to-ship products can track stock per size. */
export const tracksSizes = (p: Pick<P, "madeToOrder" | "sizeStock">) => !p.madeToOrder && Object.keys(p.sizeStock ?? {}).length > 0;

/** Units that can be sold for this line right now (made-to-order is unlimited). */
export function available(p: P, variant?: string | null) {
  if (p.madeToOrder) return Infinity;
  if (tracksSizes(p)) return p.sizeStock[sizeOf(variant)] ?? 0;
  return p.stock;
}

async function log(q: Q, m: typeof s.stockMovements.$inferInsert) {
  await q.insert(s.stockMovements).values(m);
}

/** Takes stock for an order line. Returns false if there isn't enough (nothing is changed). */
export async function reserve(q: Q, p: P, variant: string | null | undefined, qty: number, orderId?: number) {
  if (p.madeToOrder) return true;
  const size = sizeOf(variant);
  if (tracksSizes(p)) {
    if (!size || !(size in p.sizeStock)) return false;
    const r = await q
      .update(s.products)
      .set({
        sizeStock: sql`jsonb_set(${s.products.sizeStock}, ${`{${size}}`}::text[], to_jsonb(coalesce((${s.products.sizeStock}->>${size})::int, 0) - ${qty}))`,
        stock: sql`${s.products.stock} - ${qty}`,
      })
      .where(and(eq(s.products.id, p.id), sql`coalesce((${s.products.sizeStock}->>${size})::int, 0) >= ${qty}`))
      .returning({ after: sql<number>`(${s.products.sizeStock}->>${size})::int` });
    if (!r.length) return false;
    await log(q, { productId: p.id, size, delta: -qty, after: Number(r[0].after), reason: "order", orderId });
    return true;
  }
  const r = await q
    .update(s.products)
    .set({ stock: sql`${s.products.stock} - ${qty}` })
    .where(and(eq(s.products.id, p.id), sql`${s.products.stock} >= ${qty}`))
    .returning({ after: s.products.stock });
  if (!r.length) return false;
  await log(q, { productId: p.id, size: "", delta: -qty, after: r[0].after, reason: "order", orderId });
  return true;
}

/** Puts stock back (cancel / return). Made-to-order products are skipped. */
export async function release(q: Q, productId: number, variant: string | null | undefined, qty: number, reason: Reason, orderId?: number) {
  const p = await q.query.products.findFirst({ where: eq(s.products.id, productId), columns: { id: true, madeToOrder: true, stock: true, sizeStock: true } });
  if (!p || p.madeToOrder) return;
  const size = sizeOf(variant);
  if (tracksSizes(p) && size in p.sizeStock) {
    const r = await q
      .update(s.products)
      .set({
        sizeStock: sql`jsonb_set(${s.products.sizeStock}, ${`{${size}}`}::text[], to_jsonb(coalesce((${s.products.sizeStock}->>${size})::int, 0) + ${qty}))`,
        stock: sql`${s.products.stock} + ${qty}`,
      })
      .where(eq(s.products.id, p.id))
      .returning({ after: sql<number>`(${s.products.sizeStock}->>${size})::int` });
    await log(q, { productId: p.id, size, delta: qty, after: Number(r[0]?.after ?? 0), reason, orderId });
    return;
  }
  const r = await q.update(s.products).set({ stock: sql`${s.products.stock} + ${qty}` }).where(eq(s.products.id, p.id)).returning({ after: s.products.stock });
  await log(q, { productId: p.id, size: "", delta: qty, after: r[0]?.after ?? 0, reason, orderId });
}

/**
 * Sets stock to exact counts (stock take, manual edit, CSV import). With `sizes`, the product
 * tracks per-size stock and its total becomes the sum; pass an empty object to stop tracking sizes.
 */
export async function setStock(q: Q, productId: number, next: { total?: number; sizes?: Record<string, number> }, reason: Reason, by: string | null, note?: string) {
  const p = await q.query.products.findFirst({ where: eq(s.products.id, productId), columns: { id: true, stock: true, sizeStock: true } });
  if (!p) return false;
  if (next.sizes) {
    const clean = Object.fromEntries(Object.entries(next.sizes).filter(([k, v]) => /^[A-Z0-9]{1,4}$/.test(k) && Number.isInteger(v) && v >= 0));
    const total = Object.values(clean).reduce((a, b) => a + b, 0);
    for (const k of new Set([...Object.keys(clean), ...Object.keys(p.sizeStock)])) {
      const d = (clean[k] ?? 0) - (p.sizeStock[k] ?? 0);
      if (d) await log(q, { productId, size: k, delta: d, after: clean[k] ?? 0, reason, note, userName: by });
    }
    if (!Object.keys(clean).length && Object.keys(p.sizeStock).length) {
      // stopped tracking sizes: keep the old total as one count
      await q.update(s.products).set({ sizeStock: {}, updatedAt: new Date() }).where(eq(s.products.id, productId));
      return true;
    }
    await q.update(s.products).set({ sizeStock: clean, stock: Object.keys(clean).length ? total : p.stock, updatedAt: new Date() }).where(eq(s.products.id, productId));
    return true;
  }
  if (next.total == null || !Number.isInteger(next.total) || next.total < 0) return false;
  const d = next.total - p.stock;
  if (d) await log(q, { productId, size: "", delta: d, after: next.total, reason, note, userName: by });
  await q.update(s.products).set({ stock: next.total, updatedAt: new Date() }).where(eq(s.products.id, productId));
  return true;
}
