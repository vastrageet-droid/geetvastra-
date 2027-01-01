import { and, asc, avg, count, desc, eq, gte, ilike, inArray, lte, ne, or, sql, type SQL } from "drizzle-orm";
import { getDb, schema as s } from "@gv/db";
import { available, sizeOf, tracksSizes } from "./inventory";
import { DEFAULT_LOYALTY, DEFAULT_TIERS, tierFor, type LoyaltySettings, type TierSettings } from "@gv/shared/offers";
import { syncSales } from "./sales";
import { validVariant } from "@gv/shared/sizes";

export type Product = typeof s.products.$inferSelect;
export type Category = typeof s.categories.$inferSelect;
export type ProductCard = Product & { categorySlug: string | null; rating: number; reviewCount: number };

export type ShippingSettings = {
  fee: number;
  freeAbove: number;
  codEnabled: boolean;
  codFee: number;
  /** COD is not offered above this order value (0 = no limit) */
  codMax: number;
  standardDays: number;
  expressEnabled: boolean;
  expressFee: number;
  expressDays: number;
  /** Delhivery warehouse (pickup location) name, exactly as registered, and its pincode */
  pickupName: string;
  pickupPincode: string;
  /** default box, in cm */
  boxL: number;
  boxB: number;
  boxH: number;
};
export type StoreSettings = { name: string; email: string; phone: string; gstin: string; address: string };
export const SHIPPING_DEFAULTS: ShippingSettings = { fee: 199, freeAbove: 10000, codEnabled: true, codFee: 0, codMax: 50000, standardDays: 5, expressEnabled: true, expressFee: 349, expressDays: 2, pickupName: "Primary", pickupPincode: "", boxL: 35, boxB: 28, boxH: 6 };
export type TaxSettings = { percent: number; inclusive: boolean };
export type ReturnSettings = { enabled: boolean; days: number };
/** alertEmail / alertPhone: where owner alerts go (empty = the store email / phone). */
export type SupportSettings = { whatsapp: string; storeAddress: string; alertEmail: string; alertPhone: string; staffAlerts: boolean };

export async function getSettings() {
  const db = await getDb();
  const rows = await db.select().from(s.settings);
  const m = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    store: { name: "GeetVastra", email: "", phone: "", gstin: "", address: "", ...(m.store as Partial<StoreSettings> | undefined) } as StoreSettings,
    shipping: { ...SHIPPING_DEFAULTS, ...(m.shipping as Partial<ShippingSettings> | undefined) } as ShippingSettings,
    tax: (m.tax ?? { percent: 0, inclusive: true }) as TaxSettings,
    returns: { enabled: true, days: 7, ...(m.returns as Partial<ReturnSettings> | undefined) } as ReturnSettings,
    support: { whatsapp: "", storeAddress: "", alertEmail: "", alertPhone: "", staffAlerts: true, ...(m.support as Partial<SupportSettings> | undefined) } as SupportSettings,
    tiers: { ...DEFAULT_TIERS, ...(m.tiers as Partial<TierSettings> | undefined) } as TierSettings,
    loyalty: { ...DEFAULT_LOYALTY, ...(m.loyalty as Partial<LoyaltySettings> | undefined) } as LoyaltySettings,
  };
}

export async function listCategories(onlyActive = true) {
  const db = await getDb();
  const rows = await db
    .select({ c: s.categories, n: count(s.products.id) })
    .from(s.categories)
    .leftJoin(s.products, and(eq(s.products.categoryId, s.categories.id), eq(s.products.status, "active")))
    .where(onlyActive ? eq(s.categories.active, true) : undefined)
    .groupBy(s.categories.id)
    .orderBy(asc(s.categories.sortOrder));
  return rows.map((r) => ({ ...r.c, productCount: Number(r.n) }));
}

export type Filters = {
  q?: string;
  category?: string;
  occasion?: string;
  pattern?: string;
  min?: number;
  max?: number;
  inStock?: boolean;
  /** stitched stock that ships right away */
  ready?: boolean;
  /** marked down (MRP above price) */
  sale?: boolean;
  fabric?: string;
  /** colour family, see @gv/shared/colours */
  colour?: string;
  size?: string;
  sort?: "new" | "price-asc" | "price-desc" | "rating" | "popular" | "discount";
  page?: number;
  ids?: number[];
};

const ratingSq = (db: Awaited<ReturnType<typeof getDb>>) =>
  db
    .select({ productId: s.reviews.productId, rating: avg(s.reviews.rating).as("rating"), reviewCount: count(s.reviews.id).as("review_count") })
    .from(s.reviews)
    .where(eq(s.reviews.status, "approved"))
    .groupBy(s.reviews.productId)
    .as("r");

export { PAGE_SIZE } from "@gv/shared/catalog";
import { PAGE_SIZE } from "@gv/shared/catalog";
import { colourOf } from "@gv/shared/colours";

export async function listProducts(f: Filters = {}) {
  await syncSales();
  const db = await getDb();
  const r = ratingSq(db);
  const where: SQL[] = [eq(s.products.status, "active")];
  if (f.q) {
    const like = `%${f.q.trim()}%`;
    where.push(or(ilike(s.products.name, like), ilike(s.products.line, like), ilike(s.products.description, like), ilike(s.products.occasion, like), ilike(s.products.pattern, like), ilike(s.products.fabric, like), ilike(s.products.work, like), sql`${s.products.tags}::text ilike ${like}`)!);
  }
  if (f.category) where.push(eq(s.categories.slug, f.category));
  if (f.occasion) where.push(eq(s.products.occasion, f.occasion));
  if (f.pattern) where.push(eq(s.products.pattern, f.pattern));
  if (f.min) where.push(gte(s.products.price, f.min));
  if (f.max) where.push(lte(s.products.price, f.max));
  if (f.inStock) where.push(sql`(${s.products.madeToOrder} or ${s.products.stock} > 0)`);
  if (f.ready) where.push(sql`(not ${s.products.madeToOrder} and ${s.products.stock} > 0)`);
  if (f.sale) where.push(sql`${s.products.mrp} > ${s.products.price}`);
  if (f.fabric) where.push(eq(s.products.fabric, f.fabric));
  if (f.colour) {
    const all = await db.select({ id: s.products.id, colors: s.products.colors }).from(s.products).where(eq(s.products.status, "active"));
    const ids = all.filter((x) => colourOf(x.colors.body) === f.colour).map((x) => x.id);
    where.push(ids.length ? inArray(s.products.id, ids) : sql`false`);
  }
  if (f.size) where.push(f.size === "Custom" ? eq(s.products.customSize, true) : sql`${s.products.sizes} @> ${JSON.stringify([f.size])}::jsonb`);
  if (f.ids) where.push(f.ids.length ? inArray(s.products.id, f.ids) : sql`false`);

  const popular = db.select({ productId: s.orderItems.productId, sold: sql<number>`sum(${s.orderItems.qty})`.as("sold") }).from(s.orderItems).groupBy(s.orderItems.productId).as("pop");

  const order =
    f.sort === "price-asc"
      ? [asc(s.products.price)]
      : f.sort === "price-desc"
        ? [desc(s.products.price)]
        : f.sort === "rating"
          ? [sql`coalesce(${r.rating}, 0) desc`, desc(s.products.id)]
          : f.sort === "popular"
            ? [sql`coalesce(${popular.sold}, 0) desc`, desc(s.products.id)]
            : f.sort === "discount"
              ? [sql`exists (select 1 from sale_items si join sales sa on sa.id = si.sale_id where si.product_id = ${s.products.id} and sa.status = 'live') desc`, sql`(${s.products.mrp} - ${s.products.price})::float / nullif(${s.products.mrp}, 0) desc nulls last`, desc(s.products.id)]
              : [desc(s.products.featured), desc(s.products.id)];

  const page = Math.min(500, Math.max(1, Math.floor(f.page ?? 1)));
  const base = db
    .select({ p: s.products, categorySlug: s.categories.slug, rating: r.rating, reviewCount: r.reviewCount })
    .from(s.products)
    .leftJoin(s.categories, eq(s.products.categoryId, s.categories.id))
    .leftJoin(r, eq(r.productId, s.products.id))
    .leftJoin(popular, eq(popular.productId, s.products.id))
    .where(and(...where));

  const [rows, [{ total }]] = await Promise.all([
    base.orderBy(...order).limit(f.ids ? 500 : PAGE_SIZE).offset(f.ids ? 0 : (page - 1) * PAGE_SIZE),
    db.select({ total: count() }).from(s.products).leftJoin(s.categories, eq(s.products.categoryId, s.categories.id)).where(and(...where)),
  ]);
  const items: ProductCard[] = rows.map((x) => ({ ...x.p, categorySlug: x.categorySlug, rating: Number(x.rating ?? 0), reviewCount: Number(x.reviewCount ?? 0) }));
  return { items, total: Number(total), pages: Math.max(1, Math.ceil(Number(total) / PAGE_SIZE)), page };
}

export async function getFacets() {
  const db = await getDb();
  const [occ, pat, range, fab] = await Promise.all([
    db.selectDistinct({ v: s.products.occasion }).from(s.products).where(eq(s.products.status, "active")),
    db.selectDistinct({ v: s.products.pattern }).from(s.products).where(eq(s.products.status, "active")),
    db.select({ min: sql<number>`min(${s.products.price})`, max: sql<number>`max(${s.products.price})` }).from(s.products).where(eq(s.products.status, "active")),
    db.selectDistinct({ v: s.products.fabric }).from(s.products).where(eq(s.products.status, "active")),
  ]);
  return { occasions: occ.map((o) => o.v).sort(), patterns: pat.map((o) => o.v).sort(), fabrics: fab.map((o) => o.v).sort(), min: Number(range[0].min ?? 0), max: Number(range[0].max ?? 0) };
}

export async function getProduct(slug: string) {
  await syncSales();
  const db = await getDb();
  const p = await db.query.products.findFirst({ where: and(eq(s.products.slug, slug), eq(s.products.status, "active")), with: { category: true } });
  if (!p) return null;
  const reviews = await db
    .select({ r: s.reviews, name: s.users.name })
    .from(s.reviews)
    .innerJoin(s.users, eq(s.users.id, s.reviews.userId))
    .where(and(eq(s.reviews.productId, p.id), eq(s.reviews.status, "approved")))
    .orderBy(desc(s.reviews.helpful), desc(s.reviews.createdAt));
  const rating = reviews.length ? reviews.reduce((a, x) => a + x.r.rating, 0) / reviews.length : 0;
  // "Verified buyer" only for reviewers with a delivered order of this product.
  const reviewers = [...new Set(reviews.map((x) => x.r.userId))];
  const buyers = reviewers.length
    ? await db
        .selectDistinct({ userId: s.orders.userId })
        .from(s.orders)
        .innerJoin(s.orderItems, eq(s.orderItems.orderId, s.orders.id))
        .where(and(inArray(s.orders.userId, reviewers), eq(s.orderItems.productId, p.id), eq(s.orders.status, "delivered")))
    : [];
  const verified = new Set(buyers.map((b) => b.userId));
  const related = await listProducts({ category: p.category?.slug ?? undefined, sort: "popular" });
  return {
    product: p,
    reviews: reviews.map((x) => ({ ...x.r, name: x.name || "GeetVastra customer", verified: verified.has(x.r.userId) })),
    rating,
    related: related.items.filter((x) => x.id !== p.id).slice(0, 4),
  };
}

export async function wishlistIds(userId?: number | null) {
  if (!userId) return [] as number[];
  const db = await getDb();
  const rows = await db.select({ id: s.wishlist.productId }).from(s.wishlist).where(eq(s.wishlist.userId, userId));
  return rows.map((r) => r.id);
}

/* ------------------------------------------------------------------ */
/* Server-side pricing (never trust client prices)                      */
/* ------------------------------------------------------------------ */
export type CartLine = { slug: string; qty: number; variant?: string | null; bundle?: string | null };

export type PriceExtras = { userId?: number | null; usePoints?: boolean; giftCode?: string | null; shippingMethod?: "standard" | "express" };

export async function priceCart(lines: CartLine[], couponCode?: string | null, payment: "cod" | "online" = "online", extras: PriceExtras = {}) {
  await syncSales();
  const db = await getDb();
  const settings = await getSettings();
  // a bag never needs more than 30 lines; also guards against oversized requests
  lines = (Array.isArray(lines) ? lines : []).slice(0, 30).filter((l) => l && typeof l.slug === "string" && l.slug.length <= 120 && (l.variant == null || (typeof l.variant === "string" && l.variant.length <= 300)));
  const slugs = [...new Set(lines.map((l) => l.slug))];
  const prods = slugs.length ? await db.select().from(s.products).where(and(inArray(s.products.slug, slugs), ne(s.products.status, "draft"))) : [];
  const bySlug = new Map(prods.map((p) => [p.slug, p]));
  const bundleCount = lines.filter((l) => l.bundle === "weave" && bySlug.has(l.slug)).length;

  const problems: string[] = [];
  const items = lines.flatMap((l) => {
    const p = bySlug.get(l.slug);
    if (!p) {
      problems.push(`"${l.slug}" is no longer available`);
      return [];
    }
    const qty = Math.max(1, Math.min(10, Math.floor(l.qty)));
    const size = sizeOf(l.variant);
    if (tracksSizes(p) && !size) problems.push(`${p.name} is ready to ship in standard sizes only. Please pick a size.`);
    else {
      const avail = available(p, l.variant);
      if (avail < qty) problems.push(avail === 0 ? `${p.name}${size ? ` in size ${size}` : ""} is out of stock` : `Only ${avail} left of ${p.name}${size ? ` in size ${size}` : ""}`);
    }
    if (!validVariant(l.variant, p.sizes, p.customSize)) problems.push(`Choose a size for ${p.name}`);
    const unit = l.bundle === "weave" && bundleCount >= 3 ? Math.round(p.price * 0.9) : p.price;
    return [{ product: p, qty, variant: l.variant ?? null, unit, total: unit * qty }];
  });

  const subtotal = items.reduce((a, i) => a + i.total, 0);
  let discount = 0;
  let coupon: typeof s.coupons.$inferSelect | null = null;
  let couponError: string | null = null;
  let freeShipping = false;
  if (couponCode) {
    coupon = (await db.query.coupons.findFirst({ where: eq(s.coupons.code, couponCode.trim().toUpperCase()) })) ?? null;
    const now = new Date();
    // which bag lines the coupon covers
    const eligible = coupon
      ? items.filter((i) => coupon!.appliesTo === "all" || (coupon!.appliesTo === "categories" ? i.product.categoryId != null && coupon!.categoryIds.includes(i.product.categoryId) : coupon!.productSlugs.includes(i.product.slug)))
      : [];
    const base = eligible.reduce((a, i) => a + i.total, 0);
    if (!coupon || !coupon.active) couponError = "This coupon doesn't exist";
    else if (coupon.startsAt && coupon.startsAt > now) couponError = `This coupon starts on ${coupon.startsAt.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`;
    else if (coupon.expiresAt && coupon.expiresAt < now) couponError = "This coupon has expired";
    else if (coupon.usageLimit != null && coupon.used >= coupon.usageLimit) couponError = "This coupon has been fully used";
    else if (items.length && !eligible.length) couponError = "This coupon doesn't apply to the items in your cart";
    else if (subtotal < coupon.minOrder) couponError = `Add ₹${(coupon.minOrder - subtotal).toLocaleString("en-IN")} more to use this coupon`;
    else if ((coupon.firstOrderOnly || coupon.perUserLimit != null) && extras.userId) {
      const [{ n, withCode }] = await db
        .select({ n: count(), withCode: sql<number>`count(*) filter (where ${s.orders.couponCode} = ${coupon.code})`.mapWith(Number) })
        .from(s.orders)
        .where(and(eq(s.orders.userId, extras.userId), ne(s.orders.status, "cancelled")));
      if (coupon.firstOrderOnly && n > 0) couponError = "This coupon is for your first order only";
      else if (coupon.perUserLimit != null && withCode >= coupon.perUserLimit) couponError = coupon.perUserLimit === 1 ? "You've already used this coupon" : `You've used this coupon ${withCode} times, the limit`;
    }
    if (!couponError && coupon) {
      if (coupon.type === "shipping") freeShipping = true;
      else {
        discount = coupon.type === "percent" ? Math.round((base * coupon.value) / 100) : coupon.value;
        if (coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount);
        discount = Math.min(discount, base);
      }
    }
    if (couponError) coupon = null;
  }
  // Automatic spend-more-save-more offer. It doesn't stack with a money-off coupon: the bigger saving wins.
  // A free-shipping coupon stacks with it.
  const tier = tierFor(subtotal, settings.tiers);
  let tierDiscount = 0;
  let notice: string | null = null;
  if (freeShipping && tier.off > 0) tierDiscount = Math.min(tier.off, subtotal);
  else if (tier.off > discount) {
    if (coupon) notice = `Your ${coupon.code} coupon was swapped for the bigger ₹${tier.off.toLocaleString("en-IN")} order offer`;
    tierDiscount = Math.min(tier.off, subtotal);
    discount = 0;
    coupon = null;
  }
  const after = subtotal - discount - tierDiscount;
  const sh = settings.shipping;
  const express = extras.shippingMethod === "express" && sh.expressEnabled;
  const shippingMethod: "standard" | "express" = express ? "express" : "standard";
  // Free shipping covers the standard fee; express is always charged (it's an upgrade).
  const standardFee = freeShipping || after >= sh.freeAbove ? 0 : sh.fee;
  const shipping = items.length === 0 ? 0 : standardFee + (express ? sh.expressFee : 0) + (payment === "cod" ? sh.codFee : 0);
  if (payment === "cod" && sh.codMax > 0 && after > sh.codMax) problems.push(`Cash on delivery is available up to ₹${sh.codMax.toLocaleString("en-IN")}. Please pay online.`);
  const tax = settings.tax.inclusive ? 0 : Math.round((after * settings.tax.percent) / 100);
  const gross = after + shipping + tax;

  // Loyalty points (1 point = ₹1), capped at a share of the order.
  let pointsBalance = 0;
  let pointsUsed = 0;
  let pointsMax = 0;
  if (extras.userId && settings.loyalty.enabled && items.length) {
    const { pointsBalance: bal } = await import("./loyalty");
    pointsBalance = await bal(db, extras.userId);
    pointsMax = Math.min(pointsBalance, Math.floor((after * settings.loyalty.redeemCapPercent) / 100), gross);
    if (pointsMax < settings.loyalty.minRedeem) pointsMax = 0;
    if (extras.usePoints) pointsUsed = pointsMax;
  }

  // Gift card
  let giftCard: { code: string; balance: number } | null = null;
  let giftCardAmount = 0;
  let giftCardError: string | null = null;
  if (extras.giftCode?.trim()) {
    const code = extras.giftCode.trim().toUpperCase();
    const g = await db.query.giftCards.findFirst({ where: eq(s.giftCards.code, code) });
    if (!g || g.status !== "active") giftCardError = "This gift card code isn't valid";
    else if (g.expiresAt && g.expiresAt < new Date()) giftCardError = "This gift card has expired";
    else if (g.balance <= 0) giftCardError = "This gift card has no balance left";
    else {
      giftCard = { code: g.code, balance: g.balance };
      giftCardAmount = Math.min(g.balance, gross - pointsUsed);
    }
  }
  const total = gross - pointsUsed - giftCardAmount;
  return {
    items,
    subtotal,
    discount,
    tierDiscount,
    nextTier: tier.next ? { ...tier.next, gap: tier.next.min - subtotal } : null,
    notice,
    shipping,
    shippingMethod,
    freeShipping,
    tax,
    pointsBalance,
    pointsMax,
    pointsUsed,
    giftCard,
    giftCardAmount,
    giftCardError,
    total,
    coupon,
    couponError,
    problems,
    settings,
  };
}
