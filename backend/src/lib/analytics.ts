import { and, asc, count, countDistinct, desc, eq, gte, isNotNull, lt, lte, sql } from "drizzle-orm";
import { getDb, schema as s } from "@gv/db";

const DAY = 86_400_000;
const live = sql`${s.orders.status} not in ('cancelled','returned')`;
const istDay = (col: unknown) => sql<string>`to_char(${col} at time zone 'Asia/Kolkata', 'YYYY-MM-DD')`;

export type Kpis = { revenue: number; orders: number; aov: number; customers: number; newCustomers: number; conversion: number; sessions: number };

async function kpis(from: Date, to: Date): Promise<Kpis> {
  const db = await getDb();
  const inRange = (c: typeof s.orders.createdAt | typeof s.users.createdAt | typeof s.events.createdAt) => and(gte(c, from), lt(c, to));
  const [[o], [nc], [ses]] = await Promise.all([
    db
      .select({
        revenue: sql<number>`coalesce(sum(${s.orders.total}), 0)`.mapWith(Number),
        orders: count(),
        customers: sql<number>`count(distinct coalesce(${s.orders.userId}::text, ${s.orders.email}))`.mapWith(Number),
      })
      .from(s.orders)
      .where(and(inRange(s.orders.createdAt), live)),
    db.select({ n: count() }).from(s.users).where(and(inRange(s.users.createdAt), eq(s.users.role, "customer"))),
    db.select({ n: countDistinct(s.events.sessionId) }).from(s.events).where(and(inRange(s.events.createdAt), isNotNull(s.events.sessionId))),
  ]);
  return {
    revenue: o.revenue,
    orders: o.orders,
    aov: o.orders ? Math.round(o.revenue / o.orders) : 0,
    customers: o.customers,
    newCustomers: nc.n,
    sessions: ses.n,
    conversion: ses.n ? o.orders / ses.n : 0,
  };
}

export async function getAnalytics(days: number) {
  const db = await getDb();
  const to = new Date();
  const from = new Date(to.getTime() - days * DAY);
  const prevFrom = new Date(from.getTime() - days * DAY);
  const orderRange = and(gte(s.orders.createdAt, from), lt(s.orders.createdAt, to));
  const eventRange = and(gte(s.events.createdAt, from), lt(s.events.createdAt, to));

  const [cur, prev, daily, statuses, funnelRows, topProducts, byCategory, searches, viewed, payments] = await Promise.all([
    kpis(from, to),
    kpis(prevFrom, from),
    db
      .select({ day: istDay(s.orders.createdAt), revenue: sql<number>`coalesce(sum(${s.orders.total}), 0)`.mapWith(Number), orders: count() })
      .from(s.orders)
      .where(and(orderRange, live))
      .groupBy(istDay(s.orders.createdAt)),
    db.select({ status: s.orders.status, n: count() }).from(s.orders).where(orderRange).groupBy(s.orders.status),
    db.select({ type: s.events.type, n: countDistinct(s.events.sessionId) }).from(s.events).where(and(eventRange, isNotNull(s.events.sessionId))).groupBy(s.events.type),
    db
      .select({
        id: s.orderItems.productId,
        name: s.orderItems.name,
        qty: sql<number>`sum(${s.orderItems.qty})`.mapWith(Number),
        revenue: sql<number>`sum(${s.orderItems.qty} * ${s.orderItems.price})`.mapWith(Number),
      })
      .from(s.orderItems)
      .innerJoin(s.orders, eq(s.orders.id, s.orderItems.orderId))
      .where(and(orderRange, live))
      .groupBy(s.orderItems.productId, s.orderItems.name)
      .orderBy(desc(sql`4`))
      .limit(8),
    db
      .select({ name: sql<string>`coalesce(${s.categories.name}, 'Uncategorised')`, revenue: sql<number>`sum(${s.orderItems.qty} * ${s.orderItems.price})`.mapWith(Number) })
      .from(s.orderItems)
      .innerJoin(s.orders, eq(s.orders.id, s.orderItems.orderId))
      .leftJoin(s.products, eq(s.products.id, s.orderItems.productId))
      .leftJoin(s.categories, eq(s.categories.id, s.products.categoryId))
      .where(and(orderRange, live))
      .groupBy(sql`1`)
      .orderBy(desc(sql`2`)),
    db
      .select({ q: sql<string>`lower(${s.events.meta}->>'q')`, n: count() })
      .from(s.events)
      .where(and(eventRange, eq(s.events.type, "search"), sql`${s.events.meta}->>'q' is not null`))
      .groupBy(sql`1`)
      .orderBy(desc(sql`2`))
      .limit(8),
    db
      .select({ name: s.products.name, slug: s.products.slug, n: count() })
      .from(s.events)
      .innerJoin(s.products, eq(s.products.id, s.events.productId))
      .where(and(eventRange, eq(s.events.type, "product_view")))
      .groupBy(s.products.id)
      .orderBy(desc(count()))
      .limit(8),
    db.select({ method: s.orders.paymentMethod, n: count() }).from(s.orders).where(and(orderRange, live)).groupBy(s.orders.paymentMethod),
  ]);

  // one point per IST day, zero-filled
  const map = new Map(daily.map((d) => [d.day, d]));
  const series: { day: string; revenue: number; orders: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const key = new Date(to.getTime() - i * DAY + 5.5 * 3_600_000).toISOString().slice(0, 10);
    series.push({ day: key, revenue: map.get(key)?.revenue ?? 0, orders: map.get(key)?.orders ?? 0 });
  }

  const f = Object.fromEntries(funnelRows.map((r) => [r.type, r.n]));
  const funnel = [
    { label: "Visitors", n: cur.sessions },
    { label: "Viewed a product", n: f.product_view ?? 0 },
    { label: "Added to cart", n: f.add_to_cart ?? 0 },
    ...(f.checkout_start ? [{ label: "Started checkout", n: f.checkout_start }] : []),
    { label: "Ordered", n: cur.orders },
  ];

  return { days, cur, prev, series, statuses, funnel, topProducts, byCategory, searches, viewed, payments };
}

export async function lowStock(limit = 8) {
  const db = await getDb();
  return db
    .select({ id: s.products.id, name: s.products.name, stock: s.products.stock })
    .from(s.products)
    .where(and(eq(s.products.status, "active"), lte(s.products.stock, 3)))
    .orderBy(asc(s.products.stock), asc(s.products.name))
    .limit(limit);
}
