import { and, asc, count, desc, eq, gte, inArray, ne } from "drizzle-orm";
import { getDb, schema as s } from "@gv/db";
import { istDate } from "@gv/shared/appointments";
import { can, getUser, ordersFromCookie, requireUser } from "~/lib/auth";
import { cookies, notFound } from "~/http/next";
import { pointsBalance } from "~/lib/loyalty";
import { razorpayOn } from "~/lib/razorpay";
import { publicUser } from "~/lib/session";
import { getSettings, listProducts, wishlistIds } from "~/lib/store";

/**
 * Page data for the customer store. Each function checks who is asking, then returns exactly
 * what one page renders. The store calls them as loaders/store.<name>.
 */

/** The live courier booking for an order (cancelled bookings are history). */
async function shipmentFor(orderId: number) {
  const db = await getDb();
  return (await db.query.shipments.findFirst({ where: and(eq(s.shipments.orderId, orderId), ne(s.shipments.status, "cancelled")), orderBy: desc(s.shipments.id) })) ?? null;
}

async function addressesOf(userId: number) {
  return (await getDb()).select().from(s.addresses).where(eq(s.addresses.userId, userId)).orderBy(desc(s.addresses.isDefault), asc(s.addresses.id));
}

/** /account */
export async function accountHome() {
  const u = await requireUser("/account");
  const db = await getDb();
  const [points, [orders], [wish], [appt]] = await Promise.all([
    pointsBalance(db, u.id),
    db.select({ n: count() }).from(s.orders).where(eq(s.orders.userId, u.id)),
    db.select({ n: count() }).from(s.wishlist).where(eq(s.wishlist.userId, u.id)),
    db
      .select()
      .from(s.appointments)
      .where(and(eq(s.appointments.userId, u.id), inArray(s.appointments.status, ["requested", "confirmed"]), gte(s.appointments.date, istDate(0))))
      .orderBy(s.appointments.date)
      .limit(1),
  ]);
  return { user: publicUser(u), points, orders: orders.n, wish: wish.n, appt: appt ?? null };
}

/** /account/addresses */
export async function addressBook() {
  const u = await requireUser("/account/addresses");
  return addressesOf(u.id);
}

/** /account/orders */
export async function myOrders() {
  const u = await requireUser("/account/orders");
  const db = await getDb();
  return db.query.orders.findMany({ where: eq(s.orders.userId, u.id), orderBy: desc(s.orders.createdAt), with: { items: true } });
}

/** /account/orders/[number]: the order, its return, and what can still be bought again. */
export async function myOrder(number: string) {
  const u = await requireUser(`/account/orders/${number}`);
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: and(eq(s.orders.number, number), eq(s.orders.userId, u.id)), with: { items: true, events: true } });
  if (!o) notFound();
  const [{ returns: rs }, [ret], shipment] = await Promise.all([
    getSettings(),
    db.select().from(s.returns).where(eq(s.returns.orderId, o.id)).orderBy(desc(s.returns.createdAt)).limit(1),
    shipmentFor(o.id),
  ]);

  // Return window counts from the delivery date.
  const deliveredAt = [...o.events].reverse().find((e) => e.status === "delivered")?.createdAt;
  const daysLeft = deliveredAt ? rs.days - Math.floor((Date.now() - deliveredAt.getTime()) / 86400000) : 0;
  const canReturn = rs.enabled && o.status === "delivered" && daysLeft > 0 && (!ret || ret.status === "rejected");

  // Buy again: only products that are still on sale.
  const ids = o.items.map((i) => i.productId).filter((x): x is number => !!x);
  const live = ids.length ? await db.select().from(s.products).where(and(inArray(s.products.id, ids), eq(s.products.status, "active"))) : [];
  const again = o.items.flatMap((i) => {
    const p = live.find((x) => x.id === i.productId);
    return p && (p.madeToOrder || p.stock > 0) ? [{ slug: p.slug, name: p.name, price: p.price, color: p.colors.body, variant: i.variant }] : [];
  });
  return { o, shipment, canPay: razorpayOn(), ret: ret ?? null, returnDays: rs.days, daysLeft, canReturn, again };
}

/** Who may see an order: its customer, staff with order access, or the browser that placed it (signed cookie). */
async function mayView(o: { number: string; userId: number | null }) {
  const u = await getUser();
  const mine = ordersFromCookie((await cookies()).get("gv_orders")?.value);
  if (!(u && (u.id === o.userId || can(u, "orders"))) && !mine.includes(o.number)) notFound();
  return { owner: !!u && u.id === o.userId };
}

/** /order/[number]: the thank-you / tracking page. */
export async function orderPage(number: string) {
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: eq(s.orders.number, number), with: { items: true, events: true } });
  if (!o) notFound();
  const { owner } = await mayView(o);
  return { o, owner, shipment: await shipmentFor(o.id), canPay: razorpayOn() };
}

/** /invoice/[number] */
export async function invoice(number: string) {
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: eq(s.orders.number, number), with: { items: { with: { product: { columns: { hsn: true } } } } } });
  if (!o) notFound();
  await mayView(o);
  const { store, tax } = await getSettings();
  return { o, store, tax };
}

/** /checkout: saved addresses for a signed-in shopper. */
export async function checkout() {
  const u = await getUser();
  return { user: u ? publicUser(u) : null, addresses: u ? await addressesOf(u.id) : [] };
}

/** /wishlist: the shopper's saved products, newest first (null for guests: their list lives in the browser). */
export async function wishlist() {
  const u = await getUser();
  if (!u) return null;
  const db = await getDb();
  const rows = await db.select({ id: s.wishlist.productId }).from(s.wishlist).where(eq(s.wishlist.userId, u.id)).orderBy(desc(s.wishlist.createdAt));
  const ids = rows.map((r) => r.id);
  const { items } = await listProducts({ ids });
  return ids.map((id) => items.find((p) => p.id === id)).filter((p) => !!p);
}

/** /journal */
export async function journal(type: "blog" | "lookbook" | null) {
  const db = await getDb();
  return db
    .select()
    .from(s.posts)
    .where(and(eq(s.posts.status, "published"), ...(type ? [eq(s.posts.type, type)] : [])))
    .orderBy(desc(s.posts.publishedAt));
}

/** /journal/[slug]: the post (null if unpublished) with its featured products. */
export async function journalPost(slug: string) {
  const db = await getDb();
  const post = await db.query.posts.findFirst({ where: and(eq(s.posts.slug, slug), eq(s.posts.status, "published")) });
  if (!post) return null;
  const ids = post.products.length ? await db.select({ id: s.products.id }).from(s.products).where(inArray(s.products.slug, post.products)) : [];
  const [{ items }, u] = await Promise.all([ids.length ? listProducts({ ids: ids.map((x) => x.id) }) : Promise.resolve({ items: [] as Awaited<ReturnType<typeof listProducts>>["items"] }), getUser()]);
  const wished = await wishlistIds(u?.id);
  const products = post.products.map((sl) => items.find((x) => x.slug === sl)).filter((x) => !!x);
  return { post, products, wished };
}

/** /sitemap.xml */
export async function sitemap() {
  const db = await getDb();
  const [products, categories, posts] = await Promise.all([
    db.select({ slug: s.products.slug, updatedAt: s.products.updatedAt }).from(s.products).where(eq(s.products.status, "active")),
    db.select({ slug: s.categories.slug }).from(s.categories).where(eq(s.categories.active, true)),
    db.select({ slug: s.posts.slug, at: s.posts.publishedAt }).from(s.posts).where(eq(s.posts.status, "published")),
  ]);
  return { products, categories, posts };
}
