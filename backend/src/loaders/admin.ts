import { and, asc, count, desc, eq, ilike, inArray, isNull, lte, ne, or, sql, type SQL } from "drizzle-orm";
import { getDb, schema as s } from "@gv/db";
import type { OrderStatus } from "@gv/db/schema";
import { ORDER_STATUSES } from "@gv/shared/permissions";
import { can, requireStaff } from "~/lib/auth";
import { notFound } from "~/http/next";
import { getAnalytics, lowStock } from "~/lib/analytics";
import { delhiveryOn } from "~/lib/delhivery";
import { getHomeConfig } from "~/lib/home";
import { pointsBalance } from "~/lib/loyalty";
import { razorpayMode, razorpayOn } from "~/lib/razorpay";
import { syncSales } from "~/lib/sales";
import { publicUser } from "~/lib/session";
import { getSettings, listCategories } from "~/lib/store";

/**
 * Page data for the admin panel. Each function checks the staff permission its page needs,
 * then returns exactly what the page renders. The admin app calls them as loaders/admin.<name>.
 * User rows never carry password hashes, Firebase ids or session versions.
 */

/** users columns safe to show in the admin (select API) */
const USER = {
  id: s.users.id,
  name: s.users.name,
  email: s.users.email,
  phone: s.users.phone,
  phoneVerified: s.users.phoneVerified,
  role: s.users.role,
  permissions: s.users.permissions,
  blocked: s.users.blocked,
  createdAt: s.users.createdAt,
  lastLoginAt: s.users.lastLoginAt,
};
/** the same for the relational query API */
const USER_COLS = { passwordHash: false, firebaseUid: false, sessionVersion: false } as const;

const pageOf = (p: unknown) => Math.max(1, Number(p) || 1);

/** Which outside services are switched on. Their keys live only on the API server. */
export async function integrations() {
  await requireStaff();
  const env = process.env;
  return {
    razorpay: razorpayMode(),
    delhivery: delhiveryOn(),
    delhiveryStaging: env.DELHIVERY_STAGING === "1",
    delhiveryWebhook: !!env.DELHIVERY_WEBHOOK_TOKEN,
    whatsapp: !!(env.WHATSAPP_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID),
    sms: !!(env.MSG91_AUTH_KEY && env.MSG91_TEMPLATE_ID),
    email: !!(env.RESEND_API_KEY && env.EMAIL_FROM),
  };
}

/** The sidebar: who is signed in and the badge counts. */
export async function shell() {
  const u = await requireStaff();
  const db = await getDb();
  const [[pending], [unread], [reviews], [rets], [alerts], [appts], [outbox], [low], [toShip]] = await Promise.all([
    db.select({ n: count() }).from(s.orders).where(eq(s.orders.status, "pending")),
    db.select({ n: count() }).from(s.messages).where(eq(s.messages.read, false)),
    db.select({ n: count() }).from(s.reviews).where(eq(s.reviews.status, "pending")),
    db.select({ n: count() }).from(s.returns).where(eq(s.returns.status, "requested")),
    db.select({ n: count() }).from(s.stockAlerts).where(isNull(s.stockAlerts.notifiedAt)),
    db.select({ n: count() }).from(s.appointments).where(eq(s.appointments.status, "requested")),
    db.select({ n: count() }).from(s.notifications).where(eq(s.notifications.status, "pending")),
    db.select({ n: count() }).from(s.products).where(and(eq(s.products.madeToOrder, false), sql`${s.products.status} <> 'draft'`, sql`${s.products.stock} <= ${s.products.lowStock}`)),
    db.select({ n: count() }).from(s.orders).where(and(or(inArray(s.orders.status, ["confirmed", "packed"]), and(eq(s.orders.status, "pending"), eq(s.orders.paymentMethod, "cod"))), sql`not exists (select 1 from shipments sh where sh.order_id = ${s.orders.id} and sh.status <> 'cancelled')`)),
  ]);
  return {
    user: publicUser(u),
    badges: { pending: pending.n, unread: unread.n, reviews: reviews.n, returns: rets.n, alerts: alerts.n, appointments: appts.n, outbox: outbox.n, low: low.n, toShip: toShip.n },
  };
}

/** /admin */
export async function dashboard() {
  const u = await requireStaff();
  const db = await getDb();
  const [a, recent, low, [pending]] = await Promise.all([
    can(u, "analytics") ? getAnalytics(30) : null,
    can(u, "orders") ? db.query.orders.findMany({ orderBy: desc(s.orders.createdAt), limit: 6 }) : [],
    can(u, "products") ? lowStock(6) : [],
    db.select({ n: count() }).from(s.orders).where(eq(s.orders.status, "pending")),
  ]);
  return { user: publicUser(u), a, recent, low, pending: pending.n };
}

/** /admin/analytics */
export async function analytics(days: number) {
  await requireStaff("analytics");
  return getAnalytics(days);
}

/** /admin/activity */
export async function activity(page: number, per: number) {
  await requireStaff("staff");
  const db = await getDb();
  const p = pageOf(page);
  const [rows, [{ n }]] = await Promise.all([db.select().from(s.auditLog).orderBy(desc(s.auditLog.createdAt)).limit(per).offset((p - 1) * per), db.select({ n: count() }).from(s.auditLog)]);
  return { rows, n };
}

/** /admin/alerts: shoppers waiting for a restock, newest first. */
export async function stockAlerts() {
  await requireStaff("products");
  return (await getDb())
    .select({ a: s.stockAlerts, p: { id: s.products.id, name: s.products.name, slug: s.products.slug, stock: s.products.stock, madeToOrder: s.products.madeToOrder } })
    .from(s.stockAlerts)
    .innerJoin(s.products, eq(s.products.id, s.stockAlerts.productId))
    .where(isNull(s.stockAlerts.notifiedAt))
    .orderBy(desc(s.stockAlerts.createdAt));
}

/** /admin/appointments */
export async function appointments() {
  await requireStaff("messages");
  return (await getDb()).select().from(s.appointments).orderBy(asc(s.appointments.date), asc(s.appointments.slot), desc(s.appointments.createdAt));
}

/** /admin/coupons */
export async function coupons() {
  await requireStaff("coupons");
  const db = await getDb();
  const [rows, cats] = await Promise.all([db.select().from(s.coupons).orderBy(desc(s.coupons.id)), db.select({ id: s.categories.id, name: s.categories.name }).from(s.categories).orderBy(s.categories.name)]);
  return { rows, cats };
}

/** /admin/customers */
export async function customers(sp: { q?: string; blocked?: string; sort?: string; page?: string }, per: number) {
  await requireStaff("customers");
  const db = await getDb();
  const page = pageOf(sp.page);
  const where: SQL[] = [eq(s.users.role, "customer")];
  if (sp.q) where.push(or(ilike(s.users.name, `%${sp.q}%`), ilike(s.users.email, `%${sp.q}%`), ilike(s.users.phone, `%${sp.q}%`))!);
  if (sp.blocked === "1") where.push(eq(s.users.blocked, true));
  const w = and(...where);
  const live = sql`${s.orders.status} not in ('cancelled','returned')`;
  const spent = sql<number>`coalesce(sum(${s.orders.total}) filter (where ${live}), 0)`.mapWith(Number);
  const orders = sql<number>`count(${s.orders.id}) filter (where ${live})`.mapWith(Number);
  const order = sp.sort === "spent" ? desc(spent) : sp.sort === "orders" ? desc(orders) : desc(s.users.createdAt);
  const [rows, [{ n }]] = await Promise.all([
    db
      .select({ u: USER, spent, orders, last: sql<Date | null>`max(${s.orders.createdAt})`.mapWith((v) => (v ? new Date(v) : null)) })
      .from(s.users)
      .leftJoin(s.orders, eq(s.orders.userId, s.users.id))
      .where(w)
      .groupBy(s.users.id)
      .orderBy(order)
      .limit(per)
      .offset((page - 1) * per),
    db.select({ n: count() }).from(s.users).where(w),
  ]);
  return { rows, n };
}

/** /admin/customers/[id] */
export async function customer(id: number) {
  const me = await requireStaff("customers");
  const db = await getDb();
  const u = await db.query.users.findFirst({ where: eq(s.users.id, id), columns: USER_COLS, with: { orders: { orderBy: desc(s.orders.createdAt) }, addresses: true } });
  if (!u) notFound();
  const [wish, revs, points] = await Promise.all([
    db.select({ name: s.products.name, slug: s.products.slug }).from(s.wishlist).innerJoin(s.products, eq(s.products.id, s.wishlist.productId)).where(eq(s.wishlist.userId, id)),
    db.select().from(s.reviews).where(eq(s.reviews.userId, id)),
    pointsBalance(db, id),
  ]);
  return { me: publicUser(me), u, wish, revs, points };
}

/** /admin/gift-cards */
export async function giftCards() {
  await requireStaff("coupons");
  return (await getDb()).select({ g: s.giftCards, buyer: s.users.name }).from(s.giftCards).leftJoin(s.users, eq(s.users.id, s.giftCards.purchaserId)).orderBy(desc(s.giftCards.createdAt)).limit(200);
}

/** /admin/homepage: the layout plus every product to pick from. */
export async function homepage() {
  await requireStaff("homepage");
  const [config, rows] = await Promise.all([getHomeConfig(), (await getDb()).select().from(s.products).orderBy(asc(s.products.name))]);
  return { config, products: rows.map((p) => ({ slug: p.slug, name: p.name, kind: p.kind, status: p.status, color: p.colors.body, price: p.price })) };
}

/** /admin/inventory */
export async function inventory(sp: { type?: string; q?: string; level?: string; page?: string }, per: number) {
  await requireStaff("products");
  const db = await getDb();
  const page = pageOf(sp.page);
  const where: SQL[] = [];
  const type = sp.type ?? "rts";
  if (type === "rts") where.push(eq(s.products.madeToOrder, false));
  if (type === "mto") where.push(eq(s.products.madeToOrder, true));
  if (sp.q) where.push(or(ilike(s.products.name, `%${sp.q}%`), ilike(s.products.sku, `%${sp.q}%`), ilike(s.products.slug, `%${sp.q}%`))!);
  if (sp.level === "low") where.push(sql`${s.products.stock} <= ${s.products.lowStock} and ${s.products.stock} > 0`);
  if (sp.level === "out") where.push(sql`(${s.products.stock} = 0 or exists (select 1 from jsonb_each_text(${s.products.sizeStock}) e where e.value::int = 0))`);
  const w = where.length ? and(...where) : undefined;
  const [rows, [{ n }], [sum]] = await Promise.all([
    db.select().from(s.products).where(w).orderBy(asc(s.products.stock), asc(s.products.name)).limit(per).offset((page - 1) * per),
    db.select({ n: count() }).from(s.products).where(w),
    db
      .select({
        units: sql<number>`coalesce(sum(${s.products.stock}) filter (where not ${s.products.madeToOrder}), 0)::int`,
        value: sql<number>`coalesce(sum(${s.products.stock} * ${s.products.price}) filter (where not ${s.products.madeToOrder}), 0)::bigint`,
        low: sql<number>`count(*) filter (where not ${s.products.madeToOrder} and ${s.products.stock} <= ${s.products.lowStock} and ${s.products.stock} > 0)::int`,
        out: sql<number>`count(*) filter (where not ${s.products.madeToOrder} and ${s.products.stock} = 0)::int`,
      })
      .from(s.products),
  ]);
  return { rows, n, sum: { units: Number(sum.units), value: Number(sum.value), low: Number(sum.low), out: Number(sum.out) } };
}

/** /admin/inventory/[id]: one product's stock history. */
export async function stockHistory(id: number) {
  await requireStaff("products");
  const db = await getDb();
  const p = await db.query.products.findFirst({ where: eq(s.products.id, id) });
  if (!p) notFound();
  const moves = await db
    .select({ m: s.stockMovements, number: s.orders.number })
    .from(s.stockMovements)
    .leftJoin(s.orders, eq(s.orders.id, s.stockMovements.orderId))
    .where(eq(s.stockMovements.productId, id))
    .orderBy(desc(s.stockMovements.createdAt), desc(s.stockMovements.id))
    .limit(200);
  return { p, moves };
}

/** /admin/journal */
export async function posts() {
  await requireStaff("homepage");
  return (await getDb()).select().from(s.posts).orderBy(desc(s.posts.createdAt));
}

/** /admin/messages */
export async function messages() {
  await requireStaff("messages");
  const db = await getDb();
  const [msgs, subs, [{ n }]] = await Promise.all([
    db.select().from(s.messages).orderBy(desc(s.messages.createdAt)).limit(100),
    db.select().from(s.subscribers).orderBy(desc(s.subscribers.createdAt)).limit(200),
    db.select({ n: count() }).from(s.subscribers),
  ]);
  return { msgs, subs, n };
}

/** /admin/notifications: the message outbox, plus which channels are switched on. */
export async function notifications(status: "pending" | "failed" | "sent" | null) {
  await requireStaff("orders");
  const rows = await (await getDb())
    .select({ n: s.notifications, number: s.orders.number })
    .from(s.notifications)
    .leftJoin(s.orders, eq(s.orders.id, s.notifications.orderId))
    .where(status ? eq(s.notifications.status, status) : undefined)
    .orderBy(desc(s.notifications.createdAt))
    .limit(150);
  return { rows, channels: await integrations() };
}

/** /admin/orders */
export async function orders(sp: { q?: string; status?: string; pay?: string; page?: string }, per: number) {
  await requireStaff("orders");
  const db = await getDb();
  const page = pageOf(sp.page);
  const where: SQL[] = [];
  if (sp.q) where.push(or(ilike(s.orders.number, `%${sp.q}%`), ilike(s.orders.email, `%${sp.q}%`), sql`${s.orders.address}->>'name' ilike ${"%" + sp.q + "%"}`)!);
  if (sp.status && (ORDER_STATUSES as readonly string[]).includes(sp.status)) where.push(eq(s.orders.status, sp.status as OrderStatus));
  if (sp.pay === "cod" || sp.pay === "online") where.push(eq(s.orders.paymentMethod, sp.pay));
  const w = where.length ? and(...where) : undefined;
  const [rows, [{ n }], byStatus] = await Promise.all([
    db.query.orders.findMany({ where: w, orderBy: desc(s.orders.createdAt), limit: per, offset: (page - 1) * per, with: { items: { columns: { qty: true } } } }),
    db.select({ n: count() }).from(s.orders).where(w),
    db.select({ status: s.orders.status, n: count() }).from(s.orders).groupBy(s.orders.status),
  ]);
  return { rows, n, sc: Object.fromEntries(byStatus.map((r) => [r.status, r.n])) as Record<string, number> };
}

/** /admin/orders/[number] */
export async function order(number: string) {
  const u = await requireStaff("orders");
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: eq(s.orders.number, number), with: { items: true, events: true, user: { columns: { id: true, name: true } } } });
  if (!o) notFound();
  const shipments = await db.query.shipments.findMany({ where: eq(s.shipments.orderId, o.id), orderBy: desc(s.shipments.id) });
  const ids = o.items.map((i) => i.productId).filter((x): x is number => !!x);
  const weights = ids.length ? await db.select({ id: s.products.id, w: s.products.weightGrams }).from(s.products).where(inArray(s.products.id, ids)) : [];
  const weight = o.items.reduce((a, i) => a + (weights.find((x) => x.id === i.productId)?.w ?? 800) * i.qty, 0);
  return {
    me: publicUser(u),
    o,
    shipments,
    weight,
    delhivery: delhiveryOn(),
    gatewayRefund: o.paymentMethod === "online" && !!o.paymentRef && razorpayOn(),
  };
}

/** /admin/orders/[number]/slip: the packing slip. */
export async function packingSlip(number: string) {
  await requireStaff("orders");
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: eq(s.orders.number, number), with: { items: { with: { product: { columns: { sku: true, slug: true } } } } } });
  if (!o) notFound();
  const [sh, { store, support }] = await Promise.all([db.query.shipments.findFirst({ where: eq(s.shipments.orderId, o.id), orderBy: desc(s.shipments.id) }), getSettings()]);
  return { o, sh: sh ?? null, store, support };
}

/** /admin/products */
export async function products(sp: { q?: string; status?: string; stock?: string; cat?: string; sort?: string; page?: string }, per: number) {
  await requireStaff("products");
  const db = await getDb();
  const page = pageOf(sp.page);
  const where: SQL[] = [];
  if (sp.q) where.push(or(ilike(s.products.name, `%${sp.q}%`), ilike(s.products.slug, `%${sp.q}%`), ilike(s.products.sku, `%${sp.q}%`))!);
  if (sp.status === "active" || sp.status === "draft") where.push(eq(s.products.status, sp.status));
  if (sp.stock === "low") where.push(lte(s.products.stock, 3));
  if (sp.stock === "out") where.push(eq(s.products.stock, 0));
  if (sp.cat) where.push(eq(s.products.categoryId, Number(sp.cat) || 0));
  const w = where.length ? and(...where) : undefined;
  const order = sp.sort === "stock" ? asc(s.products.stock) : sp.sort === "price" ? desc(s.products.price) : desc(s.products.updatedAt);
  const [rows, [{ n }], cats] = await Promise.all([
    db.query.products.findMany({ where: w, orderBy: [order, asc(s.products.id)], limit: per, offset: (page - 1) * per, with: { category: true } }),
    db.select({ n: count() }).from(s.products).where(w),
    listCategories(false),
  ]);
  return { rows, n, cats };
}

/** /admin/products/[id] */
export async function product(id: number) {
  await requireStaff("products");
  const p = await (await getDb()).query.products.findFirst({ where: eq(s.products.id, id) });
  if (!p) notFound();
  return { p, cats: await listCategories(false) };
}

/** /admin/products/new, /admin/categories */
export async function categories() {
  await requireStaff();
  return listCategories(false);
}

/** /admin/returns: one tab of return requests with their order lines. */
export async function returns(status: "requested" | "approved" | "picked_up" | "refunded" | "rejected") {
  await requireStaff("orders");
  const db = await getDb();
  const [rows, counts, { support }] = await Promise.all([
    db
      .select({ r: s.returns, o: s.orders, u: { name: s.users.name, phone: s.users.phone, email: s.users.email } })
      .from(s.returns)
      .innerJoin(s.orders, eq(s.orders.id, s.returns.orderId))
      .leftJoin(s.users, eq(s.users.id, s.returns.userId))
      .where(eq(s.returns.status, status))
      .orderBy(desc(s.returns.createdAt))
      .limit(100),
    db.select({ status: s.returns.status, n: count() }).from(s.returns).groupBy(s.returns.status),
    getSettings(),
  ]);
  const items = rows.length ? await db.select().from(s.orderItems).where(inArray(s.orderItems.orderId, rows.map((x) => x.o.id))) : [];
  return { rows, items, counts: Object.fromEntries(counts.map((c) => [c.status, c.n])) as Record<string, number>, support, razorpay: razorpayOn(), delhivery: delhiveryOn() };
}

/** /admin/reviews */
export async function reviews(status: "pending" | "approved" | "hidden") {
  await requireStaff("reviews");
  return (await getDb()).query.reviews.findMany({ where: eq(s.reviews.status, status), orderBy: desc(s.reviews.createdAt), limit: 100, with: { product: { columns: { name: true, slug: true } }, user: { columns: { name: true, email: true } } } });
}

/** /admin/sales: refreshes which sales are live, then lists them. */
export async function sales() {
  await requireStaff("coupons");
  await syncSales(true);
  const db = await getDb();
  const [rows, cats, counts] = await Promise.all([
    db.select().from(s.sales).orderBy(desc(s.sales.startsAt)),
    listCategories(false),
    db.select({ id: s.saleItems.saleId, n: count() }).from(s.saleItems).groupBy(s.saleItems.saleId),
  ]);
  return { rows, cats: cats.map((c) => ({ id: c.id, name: c.name })), items: Object.fromEntries(counts.map((c) => [c.id, c.n])) as Record<number, number> };
}

/** /admin/shipments */
export async function shipments(tab: string) {
  await requireStaff("orders");
  const db = await getDb();
  const noShipment = sql`not exists (select 1 from shipments sh where sh.order_id = ${s.orders.id} and sh.status <> 'cancelled')`;
  const [ready, moving] = await Promise.all([
    db
      .select()
      .from(s.orders)
      .where(and(or(inArray(s.orders.status, ["confirmed", "packed"]), and(eq(s.orders.status, "pending"), eq(s.orders.paymentMethod, "cod"))), noShipment))
      .orderBy(desc(sql`${s.orders.shippingMethod} = 'express'`), s.orders.createdAt)
      .limit(200),
    db
      .select({ sh: s.shipments, number: s.orders.number, status: s.orders.status, name: sql<string>`${s.orders.address}->>'name'`, city: sql<string>`${s.orders.address}->>'city'`, method: s.orders.shippingMethod })
      .from(s.shipments)
      .innerJoin(s.orders, eq(s.orders.id, s.shipments.orderId))
      .where(and(ne(s.shipments.status, "cancelled"), tab === "delivered" ? eq(s.orders.status, "delivered") : ne(s.orders.status, "delivered")))
      .orderBy(desc(s.shipments.createdAt))
      .limit(200),
  ]);
  return { ready, moving, delhivery: delhiveryOn() };
}

/** /admin/staff */
export async function staff() {
  const me = await requireStaff("staff");
  const rows = await (await getDb()).select(USER).from(s.users).where(ne(s.users.role, "customer")).orderBy(desc(s.users.role), desc(s.users.createdAt));
  return { me: publicUser(me), staff: rows };
}

/** /admin/settings */
export async function settings() {
  await requireStaff("settings");
  const [{ store, shipping, tax, returns, support }, status] = await Promise.all([getSettings(), integrations()]);
  return { store, shipping, tax, returns, support, status };
}
