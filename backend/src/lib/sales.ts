import { and, eq, gt, inArray, lte, sql } from "drizzle-orm";
import { getDb, schema as s } from "@gv/db";

/**
 * Scheduled sales. When a sale starts, each product in it gets a lower price and its old price
 * becomes the struck-through MRP; when it ends the old prices come back. Checked lazily (at most
 * every 20 seconds) whenever the store reads prices, so no background job is needed.
 */
type G = { __gvSaleSync?: { at: number; run: Promise<void> | null } };
const g = globalThis as unknown as G;
const state = (g.__gvSaleSync ??= { at: 0, run: null });

export const salePrice = (price: number, pct: number) => Math.max(10, Math.round((price * (100 - pct)) / 1000) * 10);

export async function syncSales(force = false) {
  if (state.run) return state.run;
  if (!force && Date.now() - state.at < 20_000) return;
  state.run = run()
    .catch((e) => console.error("[sales]", e))
    .finally(() => {
      state.at = Date.now();
      state.run = null;
    });
  return state.run;
}

async function run() {
  const db = await getDb();
  const now = new Date();
  for (const x of await db.select().from(s.sales).where(and(eq(s.sales.status, "live"), lte(s.sales.endsAt, now)))) await endSale(x.id);
  await db.update(s.sales).set({ status: "ended" }).where(and(eq(s.sales.status, "scheduled"), lte(s.sales.endsAt, now)));
  for (const x of await db.select().from(s.sales).where(and(eq(s.sales.status, "scheduled"), lte(s.sales.startsAt, now), gt(s.sales.endsAt, now)))) await startSale(x.id);
}

async function startSale(id: number) {
  const db = await getDb();
  await db.transaction(async (tx) => {
    const [sale] = await tx.update(s.sales).set({ status: "live" }).where(and(eq(s.sales.id, id), eq(s.sales.status, "scheduled"))).returning();
    if (!sale) return;
    const scope =
      sale.scope === "categories"
        ? sale.categoryIds.length
          ? inArray(s.products.categoryId, sale.categoryIds)
          : sql`false`
        : sale.scope === "products"
          ? sale.productSlugs.length
            ? inArray(s.products.slug, sale.productSlugs)
            : sql`false`
          : undefined;
    // A product is only ever in one live sale at a time.
    const busy = sql`${s.products.id} in (select ${s.saleItems.productId} from ${s.saleItems} join ${s.sales} on ${s.sales.id} = ${s.saleItems.saleId} where ${s.sales.status} = 'live' and ${s.sales.id} <> ${id})`;
    const prods = await tx
      .select({ id: s.products.id, price: s.products.price, mrp: s.products.mrp })
      .from(s.products)
      .where(and(scope, sql`not ${busy}`));
    for (const p of prods) {
      const sp = salePrice(p.price, sale.percent);
      if (sp >= p.price) continue;
      await tx.insert(s.saleItems).values({ saleId: id, productId: p.id, originalPrice: p.price, originalMrp: p.mrp, salePrice: sp }).onConflictDoNothing();
      await tx
        .update(s.products)
        .set({ price: sp, mrp: Math.max(p.mrp ?? 0, p.price), updatedAt: new Date() })
        .where(eq(s.products.id, p.id));
    }
  });
}

/** Restores prices. If staff changed a product's price during the sale, their price is kept. */
export async function endSale(id: number) {
  const db = await getDb();
  await db.transaction(async (tx) => {
    const [sale] = await tx.update(s.sales).set({ status: "ended" }).where(and(eq(s.sales.id, id), eq(s.sales.status, "live"))).returning();
    if (!sale) return;
    const items = await tx.select().from(s.saleItems).where(eq(s.saleItems.saleId, id));
    for (const it of items)
      await tx
        .update(s.products)
        .set({ price: it.originalPrice, mrp: it.originalMrp, updatedAt: new Date() })
        .where(and(eq(s.products.id, it.productId), eq(s.products.price, it.salePrice)));
  });
}

/** The sale to announce in the banner: live, with the soonest end. */
export async function liveSale() {
  await syncSales();
  const db = await getDb();
  const [x] = await db.select().from(s.sales).where(eq(s.sales.status, "live")).orderBy(s.sales.endsAt).limit(1);
  return x ?? null;
}

/** Which live sale (if any) a product is in, for the "ends in" note on the product page. */
export async function saleFor(productId: number) {
  const db = await getDb();
  const [x] = await db
    .select({ name: s.sales.name, percent: s.sales.percent, endsAt: s.sales.endsAt })
    .from(s.saleItems)
    .innerJoin(s.sales, eq(s.sales.id, s.saleItems.saleId))
    .where(and(eq(s.saleItems.productId, productId), eq(s.sales.status, "live")))
    .limit(1);
  return x ?? null;
}
