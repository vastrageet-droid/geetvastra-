import bcrypt from "bcryptjs";
import { and, eq, inArray, sql } from "drizzle-orm";
import { SIZES } from "@gv/shared/sizes";
import { revalidatePath } from "~/http/next";
import { redirect } from "~/http/next";
import { z } from "zod";
import { requireStaff, revokeSessions, type SessionUser } from "~/lib/auth";
import { slugify } from "@gv/shared/data";
import { getDb, schema as s } from "@gv/db";
import type { OrderStatus, PaymentStatus } from "@gv/db/schema";
import { DEFAULT_HOME, getHomeConfig } from "~/lib/home";
import { HomeSchema, type HomeConfig } from "@gv/shared/home-types";
import { release, setStock } from "~/lib/inventory";
import { creditDelivered, reverseOrderValue } from "~/lib/loyalty";
import { notify, orderStatusNotice, returnNotice } from "~/lib/notify";
import { sendRestockAlerts } from "~/lib/restock";
import { createReturnPickup, delhiveryOn, trackUrl } from "~/lib/delhivery";
import { giftCode } from "@gv/shared/offers";
import { razorpayOn, refundPayment } from "~/lib/razorpay";
import { GRANTABLE, ORDER_STATUSES } from "@gv/shared/permissions";
import { getSettings } from "~/lib/store";
import type { FormState } from "./auth";

/* ---------- helpers ---------- */
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const num = (fd: FormData, k: string): number | null => {
  const v = str(fd, k);
  if (v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n) : NaN;
};
const bool = (fd: FormData, k: string) => fd.get(k) === "on";
const inrFmt = (n: number) => "₹" + n.toLocaleString("en-IN");

async function audit(u: SessionUser, action: string, entity: string, entityId?: string | number | null, meta?: Record<string, unknown>) {
  const db = await getDb();
  await db.insert(s.auditLog).values({ userId: u.id, userName: u.name, action, entity, entityId: entityId == null ? null : String(entityId), meta: meta ?? null });
}

/* ---------- products ---------- */
export async function saveProduct(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("products");
  const db = await getDb();
  const id = num(fd, "id");
  const name = str(fd, "name");
  const price = num(fd, "price");
  const mrp = num(fd, "mrp");
  const stock = num(fd, "stock") ?? 0;
  if (!name) return { error: "Name is required." };
  if (!price || price < 1) return { error: "Enter a valid price." };
  if (Number.isNaN(mrp) || (mrp != null && mrp < price)) return { error: "MRP must be empty or at least the selling price." };
  if (Number.isNaN(stock) || stock < 0) return { error: "Stock must be 0 or more." };
  const slug = slugify(str(fd, "slug") || name);
  if (!slug) return { error: "Enter a valid slug." };
  const clash = await db.query.products.findFirst({ where: eq(s.products.slug, slug), columns: { id: true } });
  if (clash && clash.id !== id) return { error: `The URL "${slug}" is already used by another product.` };

  let images: string[] = [];
  try {
    const raw = JSON.parse(str(fd, "images") || "[]");
    if (Array.isArray(raw)) images = raw.filter((x): x is string => typeof x === "string" && /^(\/uploads\/|\/images\/|https:\/\/)/.test(x)).slice(0, 8);
  } catch {}
  const hex = (k: string, d: string) => (/^#[0-9a-f]{6}$/i.test(str(fd, k)) ? str(fd, k) : d);
  const categoryId = num(fd, "categoryId");

  const values = {
    slug,
    name,
    line: str(fd, "line"),
    description: str(fd, "description"),
    categoryId: categoryId && !Number.isNaN(categoryId) ? categoryId : null,
    kind: str(fd, "kind") || "suit",
    price,
    mrp,
    sku: str(fd, "sku").slice(0, 40),
    weightGrams: Math.max(50, Math.min(30000, num(fd, "weightGrams") || 800)),
    hsn: str(fd, "hsn").replace(/[^0-9]/g, "").slice(0, 10) || "6204",
    lowStock: Math.max(0, Math.min(999, num(fd, "lowStock") ?? 3)),
    colors: { body: hex("body", "#5A1A2B"), border: hex("border", "#D4B06A"), accent: hex("accent", "#5A1A2B") },
    pattern: str(fd, "pattern") || "plain",
    fabric: str(fd, "fabric") || "Chanderi silk",
    sizes: fd.getAll("sizes").map(String).filter((x) => (SIZES as readonly string[]).includes(x)),
    customSize: bool(fd, "customSize"),
    madeToOrder: bool(fd, "madeToOrder"),
    dispatchDays: Math.max(1, Math.min(60, num(fd, "dispatchDays") || 10)),
    pieces: str(fd, "pieces").slice(0, 120),
    work: str(fd, "work").slice(0, 120),
    care: str(fd, "care").slice(0, 120) || "Dry clean only",
    modelInfo: str(fd, "modelInfo").slice(0, 120),
    occasion: str(fd, "occasion") || "Festive",
    tags: str(fd, "tags").split(",").map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 12),
    images,
    featured: bool(fd, "featured"),
    status: (str(fd, "status") === "draft" ? "draft" : "active") as "active" | "draft",
    updatedAt: new Date(),
  };

  if (values.sku) {
    const dup = await db.query.products.findFirst({ where: eq(s.products.sku, values.sku), columns: { id: true } });
    if (dup && dup.id !== id) return { error: `SKU ${values.sku} is already used by another product.` };
  }
  if (id) {
    // stock is changed on the inventory page so every change is recorded
    await db.update(s.products).set(values).where(eq(s.products.id, id));
    await audit(u, "update", "product", id, { name, price, stock });
    await sendRestockAlerts([id]);
    revalidatePath("/admin/products");
    revalidatePath(`/product/${slug}`);
    return { ok: "Product saved." };
  }
  const [row] = await db.insert(s.products).values({ ...values, stock }).returning({ id: s.products.id });
  await audit(u, "create", "product", row.id, { name, price });
  revalidatePath("/admin/products");
  redirect(`/admin/products/${row.id}?created=1`);
}

export async function setProductStock(id: number, stock: number) {
  const u = await requireStaff("products");
  if (!Number.isInteger(stock) || stock < 0) return;
  const db = await getDb();
  const p = await db.query.products.findFirst({ where: eq(s.products.id, id), columns: { sizeStock: true } });
  if (!p || Object.keys(p.sizeStock).length) return; // per-size stock is edited on the inventory page
  await setStock(db, id, { total: stock }, "manual", u.name);
  await audit(u, "stock", "product", id, { stock });
  await sendRestockAlerts([id]);
  revalidatePath("/admin/products");
}

/** Copies a product as a draft (new slug, no stock) to speed up adding similar pieces. */
export async function duplicateProduct(id: number) {
  const u = await requireStaff("products");
  const db = await getDb();
  const p = await db.query.products.findFirst({ where: eq(s.products.id, id) });
  if (!p) return;
  let slug = `${p.slug}-copy`;
  for (let i = 2; await db.query.products.findFirst({ where: eq(s.products.slug, slug), columns: { id: true } }); i++) slug = `${p.slug}-copy-${i}`;
  const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = p;
  const [row] = await db.insert(s.products).values({ ...rest, slug, name: `${p.name} (copy)`, sku: "", stock: 0, sizeStock: {}, status: "draft" }).returning({ id: s.products.id });
  await audit(u, "duplicate", "product", row.id, { from: id });
  redirect(`/admin/products/${row.id}?created=1`);
}

/** Bulk actions from the product list. */
export async function bulkProducts(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("products");
  const ids = fd.getAll("ids").map(Number).filter((n) => Number.isInteger(n) && n > 0);
  const action = str(fd, "action");
  if (!ids.length) return { error: "Tick at least one product." };
  const db = await getDb();
  if (action === "publish" || action === "draft") await db.update(s.products).set({ status: action === "publish" ? "active" : "draft", updatedAt: new Date() }).where(inArray(s.products.id, ids));
  else if (action === "feature" || action === "unfeature") await db.update(s.products).set({ featured: action === "feature", updatedAt: new Date() }).where(inArray(s.products.id, ids));
  else if (action === "category") {
    const c = num(fd, "categoryId");
    if (!c) return { error: "Pick a category." };
    await db.update(s.products).set({ categoryId: c, updatedAt: new Date() }).where(inArray(s.products.id, ids));
  } else if (action === "price") {
    const pct = num(fd, "percent");
    if (pct == null || Number.isNaN(pct) || pct < -90 || pct > 300 || pct === 0) return { error: "Enter a % change between −90 and 300." };
    // round to the nearest ₹10; MRP never ends up below the price
    await db
      .update(s.products)
      .set({ price: sql`greatest(10, round(${s.products.price} * ${100 + pct} / 1000.0) * 10)::int`, updatedAt: new Date() })
      .where(inArray(s.products.id, ids));
    await db.update(s.products).set({ mrp: null }).where(and(inArray(s.products.id, ids), sql`${s.products.mrp} < ${s.products.price}`));
  } else if (action === "delete") {
    await db.delete(s.products).where(inArray(s.products.id, ids));
  } else return { error: "Choose an action." };
  await audit(u, "bulk_" + action, "product", ids.join(","), { count: ids.length });
  revalidatePath("/admin/products");
  return { ok: `Updated ${ids.length} product${ids.length === 1 ? "" : "s"}.` };
}

export async function setProductStatus(id: number, status: "active" | "draft") {
  const u = await requireStaff("products");
  await (await getDb()).update(s.products).set({ status, updatedAt: new Date() }).where(eq(s.products.id, id));
  await audit(u, status === "active" ? "publish" : "unpublish", "product", id);
  revalidatePath("/admin/products");
}

export async function deleteProduct(id: number) {
  const u = await requireStaff("products");
  const db = await getDb();
  const [p] = await db.delete(s.products).where(eq(s.products.id, id)).returning({ name: s.products.name });
  if (p) await audit(u, "delete", "product", id, { name: p.name });
  revalidatePath("/admin/products");
  redirect("/admin/products");
}

/* ---------- categories ---------- */
export async function saveCategory(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("categories");
  const db = await getDb();
  const id = num(fd, "id");
  const name = str(fd, "name");
  if (!name) return { error: "Name is required." };
  const slug = slugify(str(fd, "slug") || name);
  const clash = await db.query.categories.findFirst({ where: eq(s.categories.slug, slug), columns: { id: true } });
  if (clash && clash.id !== id) return { error: `The URL "${slug}" is already used.` };
  const values = { name, slug, description: str(fd, "description"), sortOrder: num(fd, "sortOrder") || 0, active: bool(fd, "active") };
  if (id) await db.update(s.categories).set(values).where(eq(s.categories.id, id));
  else await db.insert(s.categories).values(values);
  await audit(u, id ? "update" : "create", "category", id ?? slug, { name });
  revalidatePath("/admin/categories");
  revalidatePath("/shop");
  return { ok: id ? "Category saved." : "Category created." };
}

export async function deleteCategory(id: number) {
  const u = await requireStaff("categories");
  await (await getDb()).delete(s.categories).where(eq(s.categories.id, id));
  await audit(u, "delete", "category", id);
  revalidatePath("/admin/categories");
}

/* ---------- orders ---------- */
const DEAD: OrderStatus[] = ["cancelled", "returned"];
const PAY: PaymentStatus[] = ["pending", "paid", "failed", "refunded"];

export async function updateOrder(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("orders");
  const db = await getDb();
  const number = str(fd, "number");
  const status = str(fd, "status") as OrderStatus;
  const paymentStatus = str(fd, "paymentStatus") as PaymentStatus;
  if (!ORDER_STATUSES.includes(status)) return { error: "Unknown status." };
  if (!PAY.includes(paymentStatus)) return { error: "Unknown payment status." };
  const tracking = str(fd, "tracking") || null;
  const note = str(fd, "note") || null;

  const o = await db.query.orders.findFirst({ where: eq(s.orders.number, number), with: { items: true } });
  if (!o) return { error: "Order not found." };
  if (DEAD.includes(o.status) && !DEAD.includes(status)) return { error: "A cancelled or returned order can't be reopened. Ask the customer to place a new order." };

  // read settings before the transaction: a second query on the pool inside it can deadlock (PGlite / pool of 1)
  const loyalty = status !== o.status && status === "delivered" ? (await getSettings()).loyalty : null;
  await db.transaction(async (tx) => {
    if (!DEAD.includes(o.status) && DEAD.includes(status)) {
      for (const i of o.items) if (i.productId) await release(tx, i.productId, i.variant, i.qty, status === "returned" ? "return" : "cancel", o.id);
    }
    await tx.update(s.orders).set({ status, paymentStatus, tracking, updatedAt: new Date() }).where(eq(s.orders.id, o.id));
    if (status !== o.status || note || tracking !== o.tracking)
      await tx.insert(s.orderEvents).values({ orderId: o.id, status, note: note ?? (tracking && tracking !== o.tracking ? `Tracking: ${tracking}` : null) });
    if (status !== o.status && DEAD.includes(status)) await reverseOrderValue(tx, o);
    if (loyalty) await creditDelivered(tx, o, loyalty);
  });
  if (status !== o.status) {
    const n = orderStatusNotice({ ...o, tracking }, status);
    if (n) await notify(n);
    if (DEAD.includes(status)) await sendRestockAlerts(o.items.map((i) => i.productId).filter((x): x is number => !!x));
  }
  await audit(u, "update", "order", number, { from: o.status, to: status, paymentStatus });
  revalidatePath(`/admin/orders/${number}`);
  revalidatePath("/admin/orders");
  return { ok: "Order updated." };
}

/* ---------- customers ---------- */
export async function setBlocked(id: number, blocked: boolean) {
  const u = await requireStaff("customers");
  if (id === u.id) return;
  const db = await getDb();
  await db.update(s.users).set({ blocked }).where(sql`${s.users.id} = ${id} and ${s.users.role} = 'customer'`);
  if (blocked) await revokeSessions(id);
  await audit(u, blocked ? "block" : "unblock", "customer", id);
  revalidatePath(`/admin/customers/${id}`);
  revalidatePath("/admin/customers");
}

/* ---------- coupons ---------- */
export async function saveCoupon(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("coupons");
  const db = await getDb();
  const id = num(fd, "id");
  const code = str(fd, "code").toUpperCase();
  if (!/^[A-Z0-9]{3,20}$/.test(code)) return { error: "Code must be 3–20 letters or digits." };
  const t = str(fd, "type");
  const type: "percent" | "flat" | "shipping" = t === "flat" || t === "shipping" ? t : "percent";
  const value = type === "shipping" ? 0 : num(fd, "value");
  if (type !== "shipping" && (!value || value < 1 || (type === "percent" && value > 90))) return { error: type === "percent" ? "Percent must be 1–90." : "Enter a valid amount." };
  const scope = str(fd, "appliesTo");
  const appliesTo: "all" | "categories" | "products" = scope === "categories" || scope === "products" ? scope : "all";
  const categoryIds = fd.getAll("categoryIds").map(Number).filter((n) => Number.isInteger(n) && n > 0);
  const productSlugs = [...new Set(str(fd, "productSlugs").split(/[\s,]+/).map((x) => x.trim().toLowerCase()).filter(Boolean))].slice(0, 200);
  if (appliesTo === "categories" && !categoryIds.length) return { error: "Pick at least one category." };
  if (appliesTo === "products") {
    if (!productSlugs.length) return { error: "List at least one product slug." };
    const found = await db.select({ slug: s.products.slug }).from(s.products).where(inArray(s.products.slug, productSlugs));
    const missing = productSlugs.filter((x) => !found.some((f) => f.slug === x));
    if (missing.length) return { error: `Unknown product slug: ${missing.slice(0, 3).join(", ")}` };
  }
  const perUserLimit = num(fd, "perUserLimit");
  if (perUserLimit != null && (Number.isNaN(perUserLimit) || perUserLimit < 1)) return { error: "Per-customer limit must be 1 or more (or blank)." };
  const st = str(fd, "startsAt");
  const startsAt = st ? new Date(st + "T00:00:00+05:30") : null;
  if (startsAt && Number.isNaN(startsAt.getTime())) return { error: "Invalid start date." };
  const minOrder = num(fd, "minOrder") ?? 0;
  const maxDiscount = num(fd, "maxDiscount");
  const usageLimit = num(fd, "usageLimit");
  if ([minOrder, maxDiscount, usageLimit].some((v) => Number.isNaN(v) || (v != null && v < 0))) return { error: "Numbers must be 0 or more." };
  const exp = str(fd, "expiresAt");
  const expiresAt = exp ? new Date(exp + "T23:59:59+05:30") : null;
  if (expiresAt && Number.isNaN(expiresAt.getTime())) return { error: "Invalid expiry date." };
  if (startsAt && expiresAt && startsAt > expiresAt) return { error: "The start date is after the expiry date." };
  const clash = await db.query.coupons.findFirst({ where: eq(s.coupons.code, code), columns: { id: true } });
  if (clash && clash.id !== id) return { error: `${code} already exists.` };
  const values = {
    code,
    type,
    value: value ?? 0,
    minOrder,
    maxDiscount: type === "shipping" ? null : maxDiscount,
    usageLimit,
    expiresAt,
    startsAt,
    active: bool(fd, "active"),
    appliesTo,
    categoryIds: appliesTo === "categories" ? categoryIds : [],
    productSlugs: appliesTo === "products" ? productSlugs : [],
    firstOrderOnly: bool(fd, "firstOrderOnly"),
    perUserLimit,
    public: bool(fd, "public"),
    description: str(fd, "description").slice(0, 80),
  };
  if (id) await db.update(s.coupons).set(values).where(eq(s.coupons.id, id));
  else await db.insert(s.coupons).values(values);
  await audit(u, id ? "update" : "create", "coupon", code, { type, value });
  revalidatePath("/admin/coupons");
  return { ok: `${code} saved.` };
}

export async function deleteCoupon(id: number) {
  const u = await requireStaff("coupons");
  await (await getDb()).delete(s.coupons).where(eq(s.coupons.id, id));
  await audit(u, "delete", "coupon", id);
  revalidatePath("/admin/coupons");
}

/* ---------- reviews ---------- */
export async function setReviewStatus(id: number, status: "approved" | "hidden" | "pending") {
  const u = await requireStaff("reviews");
  const db = await getDb();
  const [r] = await db.update(s.reviews).set({ status }).where(eq(s.reviews.id, id)).returning({ productId: s.reviews.productId });
  await audit(u, status, "review", id);
  revalidatePath("/admin/reviews");
  if (r) {
    const p = await db.query.products.findFirst({ where: eq(s.products.id, r.productId), columns: { slug: true } });
    if (p) revalidatePath(`/product/${p.slug}`);
  }
}

export async function deleteReview(id: number) {
  const u = await requireStaff("reviews");
  await (await getDb()).delete(s.reviews).where(eq(s.reviews.id, id));
  await audit(u, "delete", "review", id);
  revalidatePath("/admin/reviews");
}

/* ---------- messages ---------- */
export async function setMessageRead(id: number, read: boolean) {
  await requireStaff("messages");
  await (await getDb()).update(s.messages).set({ read }).where(eq(s.messages.id, id));
  revalidatePath("/admin/messages");
}

export async function deleteMessage(id: number) {
  const u = await requireStaff("messages");
  await (await getDb()).delete(s.messages).where(eq(s.messages.id, id));
  await audit(u, "delete", "message", id);
  revalidatePath("/admin/messages");
}

/* ---------- staff (admin only) ---------- */
export async function saveStaff(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("staff");
  const db = await getDb();
  const id = num(fd, "id");
  const role = str(fd, "role") === "admin" ? "admin" : "sub_admin";
  const permissions = role === "admin" ? [] : fd.getAll("perms").map(String).filter((p) => GRANTABLE.some((g) => g.key === p));

  if (id) {
    if (id === u.id) return { error: "You can't change your own role." };
    await db.update(s.users).set({ role, permissions }).where(eq(s.users.id, id));
    await revokeSessions(id);
    await audit(u, "update", "staff", id, { role, permissions });
    revalidatePath("/admin/staff");
    return { ok: "Access updated." };
  }

  const email = str(fd, "email").toLowerCase();
  if (!z.email().safeParse(email).success) return { error: "Enter a valid email." };
  const existing = await db.query.users.findFirst({ where: eq(s.users.email, email) });
  if (existing) {
    if (existing.role !== "customer") return { error: "That person is already on the staff list." };
    await db.update(s.users).set({ role, permissions }).where(eq(s.users.id, existing.id));
    await audit(u, "promote", "staff", existing.id, { role, permissions });
    revalidatePath("/admin/staff");
    return { ok: `${existing.name} now has ${role === "admin" ? "admin" : "sub-admin"} access.` };
  }
  const name = str(fd, "name");
  const password = str(fd, "password");
  if (!name) return { error: "Name is required for a new account." };
  if (password.length < 10 || !/[a-z]/i.test(password) || !/\d/.test(password)) return { error: "Staff passwords need at least 10 characters with letters and numbers." };
  const [row] = await db.insert(s.users).values({ name, email, passwordHash: await bcrypt.hash(password, 12), role, permissions }).returning({ id: s.users.id });
  await audit(u, "create", "staff", row.id, { role, permissions });
  revalidatePath("/admin/staff");
  return { ok: `Account created for ${name}. Share the password with them privately.` };
}

export async function removeStaff(id: number) {
  const u = await requireStaff("staff");
  if (id === u.id) return;
  await (await getDb()).update(s.users).set({ role: "customer", permissions: [] }).where(eq(s.users.id, id));
  await revokeSessions(id);
  await audit(u, "revoke", "staff", id);
  revalidatePath("/admin/staff");
}

/* ---------- settings (admin only) ---------- */
export async function saveSettings(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("settings");
  const db = await getDb();
  const n = (k: string) => {
    const v = num(fd, k);
    return v == null || Number.isNaN(v) || v < 0 ? null : v;
  };
  const fee = n("fee"), freeAbove = n("freeAbove"), codFee = n("codFee"), percent = n("taxPercent");
  if (fee == null || freeAbove == null || codFee == null || percent == null || percent > 40) return { error: "Check the numbers — they must be 0 or more (tax up to 40%)." };
  const returnDays = n("returnDays");
  if (returnDays == null || returnDays < 1 || returnDays > 60) return { error: "Return window must be between 1 and 60 days." };
  const whatsapp = str(fd, "whatsapp").replace(/[^\d+]/g, "");
  if (whatsapp && whatsapp.replace(/\D/g, "").length < 10) return { error: "Enter a full WhatsApp number (10 digits, or with country code)." };
  const alertEmail = str(fd, "alertEmail").toLowerCase().slice(0, 200);
  if (alertEmail && !z.email().safeParse(alertEmail).success) return { error: "Alert email doesn't look right." };
  const alertPhone = str(fd, "alertPhone").replace(/[^\d+]/g, "");
  if (alertPhone && alertPhone.replace(/\D/g, "").length < 10) return { error: "Enter a full alert phone number (10 digits)." };
  const gstin = str(fd, "gstin").toUpperCase();
  if (gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(gstin)) return { error: "GSTIN should look like 08ABCDE1234F1Z5." };
  const pickupPincode = str(fd, "pickupPincode");
  if (pickupPincode && !/^\d{6}$/.test(pickupPincode)) return { error: "Pickup pincode must be 6 digits." };
  const box = (k: string, d: number) => Math.max(1, Math.min(200, n(k) ?? d));
  const rows = [
    { key: "store", value: { name: str(fd, "storeName") || "GeetVastra", email: str(fd, "storeEmail"), phone: str(fd, "storePhone"), gstin, address: str(fd, "storeAddressLegal").slice(0, 300) } },
    {
      key: "shipping",
      value: {
        fee,
        freeAbove,
        codEnabled: bool(fd, "codEnabled"),
        codFee,
        codMax: n("codMax") ?? 0,
        standardDays: Math.max(1, Math.min(30, n("standardDays") ?? 5)),
        expressEnabled: bool(fd, "expressEnabled"),
        expressFee: n("expressFee") ?? 349,
        expressDays: Math.max(1, Math.min(15, n("expressDays") ?? 2)),
        pickupName: str(fd, "pickupName").slice(0, 60) || "Primary",
        pickupPincode,
        boxL: box("boxL", 35),
        boxB: box("boxB", 28),
        boxH: box("boxH", 6),
      },
    },
    { key: "tax", value: { percent, inclusive: bool(fd, "taxInclusive") } },
    { key: "returns", value: { enabled: bool(fd, "returnsEnabled"), days: Math.round(returnDays) } },
    { key: "support", value: { whatsapp, storeAddress: str(fd, "storeAddress").slice(0, 200), alertEmail, alertPhone, staffAlerts: bool(fd, "staffAlerts") } },
  ];
  for (const r of rows) await db.insert(s.settings).values(r).onConflictDoUpdate({ target: s.settings.key, set: { value: r.value } });
  await audit(u, "update", "settings", null);
  revalidatePath("/", "layout");
  return { ok: "Settings saved." };
}

/* ---------- homepage content ---------- */
export async function saveHomeBlock(block: keyof HomeConfig, value: unknown): Promise<FormState> {
  const u = await requireStaff("homepage");
  if (!(block in HomeSchema.shape)) return { error: "Unknown section." };
  const parsed = HomeSchema.shape[block].safeParse(value);
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    return { error: `${i.path.join(" › ") || block}: ${i.message}` };
  }
  const db = await getDb();
  // every product a section points at must exist
  const json = JSON.stringify(parsed.data);
  const slugs = [...new Set([...json.matchAll(/"slug":"([^"]+)"/g)].map((m) => m[1]))];
  if (slugs.length) {
    const found = await db.select({ slug: s.products.slug, status: s.products.status }).from(s.products).where(inArray(s.products.slug, slugs));
    const missing = slugs.filter((x) => !found.some((f) => f.slug === x));
    if (missing.length) return { error: `Unknown product: ${missing.join(", ")}` };
  }
  const current = await getHomeConfig();
  const next = { ...current, [block]: parsed.data };
  await db.insert(s.settings).values({ key: "home", value: next }).onConflictDoUpdate({ target: s.settings.key, set: { value: next } });
  await audit(u, "update", "homepage", block);
  revalidatePath("/", "layout");
  const drafts = slugs.length ? (await db.select({ slug: s.products.slug }).from(s.products).where(and(inArray(s.products.slug, slugs), eq(s.products.status, "draft")))).length : 0;
  return { ok: drafts ? `Saved. ${drafts} draft product(s) stay hidden until published.` : "Saved — live on the homepage." };
}

export async function resetHomeBlock(block: keyof HomeConfig): Promise<FormState> {
  const u = await requireStaff("homepage");
  if (!(block in DEFAULT_HOME)) return { error: "Unknown section." };
  const db = await getDb();
  const next = { ...(await getHomeConfig()), [block]: DEFAULT_HOME[block] };
  await db.insert(s.settings).values({ key: "home", value: next }).onConflictDoUpdate({ target: s.settings.key, set: { value: next } });
  await audit(u, "reset", "homepage", block);
  revalidatePath("/", "layout");
  return { ok: "Restored the original content." };
}

/* ---------- returns & exchanges ---------- */
const RETURN_FLOW: Record<string, string[]> = {
  requested: ["approved", "rejected"],
  approved: ["picked_up", "rejected"],
  picked_up: ["refunded"],
  refunded: [],
  rejected: [],
};

export async function updateReturn(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("orders");
  const db = await getDb();
  const id = num(fd, "id");
  const status = str(fd, "status");
  const note = str(fd, "note").slice(0, 500) || null;
  const r = id ? await db.query.returns.findFirst({ where: eq(s.returns.id, id) }) : undefined;
  if (!r) return { error: "Return not found." };
  if (!RETURN_FLOW[r.status]?.includes(status)) return { error: `A ${r.status.replace("_", " ")} return can't move to ${status.replace("_", " ")}.` };
  const o = await db.query.orders.findFirst({ where: eq(s.orders.id, r.orderId), with: { items: { with: { product: true } } } });
  if (!o) return { error: "Order not found." };
  if (status === "rejected" && !note) return { error: "Add a short reason for the customer when declining." };

  const patch: Partial<typeof s.returns.$inferInsert> = {};
  let extra = "";
  let event = note;

  // Approve: book a Delhivery reverse pickup, record a courier AWB by hand, or let the customer drop it off.
  if (status === "approved") {
    const pickup = str(fd, "pickup");
    if (pickup === "delhivery") {
      if (!delhiveryOn()) return { error: "Delhivery isn't connected. Add DELHIVERY_TOKEN to .env.local, or enter an AWB by hand." };
      const { shipping } = await getSettings();
      try {
        const res = await createReturnPickup({
          number: o.number,
          address: o.address,
          items: o.items.map((i) => ({ name: i.name + (i.variant ? ` (${i.variant})` : ""), qty: i.qty, hsn: i.product?.hsn || "6204" })),
          total: o.total,
          weightGrams: o.items.reduce((a, i) => a + (i.product?.weightGrams ?? 800) * i.qty, 0),
          box: { l: shipping.boxL, b: shipping.boxB, h: shipping.boxH },
          pickup: shipping.pickupName,
        });
        patch.pickupAwb = res.awb;
      } catch (e) {
        return { error: (e as Error).message };
      }
    } else if (pickup === "awb") {
      const awb = str(fd, "awb").slice(0, 40);
      if (!awb) return { error: "Enter the courier AWB for the pickup." };
      patch.pickupAwb = awb;
    }
    if (patch.pickupAwb) {
      extra = `Pickup AWB ${patch.pickupAwb}: ${trackUrl(patch.pickupAwb)}.`;
      event = [`Reverse pickup AWB ${patch.pickupAwb}`, note].filter(Boolean).join(" · ");
    } else if (pickup === "self") {
      const { support } = await getSettings();
      extra = support.storeAddress ? `Please drop the parcel at ${support.storeAddress}.` : "Please courier the parcel back to us; we'll share the address on WhatsApp.";
    }
  }

  // Complete: refund the money (returns) or close the exchange.
  if (status === "refunded" && r.type === "return") {
    const method = str(fd, "method") as "razorpay" | "manual" | "credit";
    const max = o.total;
    const amount = num(fd, "amount") ?? max;
    if (!Number.isInteger(amount) || amount < 0 || amount > max) return { error: `Refund must be between ₹0 and ${max.toLocaleString("en-IN")}.` };
    if (method === "razorpay") {
      if (!razorpayOn() || o.paymentMethod !== "online" || !o.paymentRef || o.paymentStatus !== "paid") return { error: "This order wasn't paid online through Razorpay. Use a manual refund or store credit." };
      if (amount > 0) {
        try {
          patch.refundRef = await refundPayment(o.paymentRef, amount, { order: o.number, reason: "return " + r.id });
        } catch (e) {
          return { error: "Razorpay refused the refund: " + (e as Error).message };
        }
      }
      extra = `Refund of ${inrFmt(amount)} started to your original payment method${patch.refundRef ? ` (ref ${patch.refundRef})` : ""}; it reaches you in 5–7 working days.`;
    } else if (method === "manual") {
      const ref = str(fd, "ref").slice(0, 80);
      if (amount > 0 && !ref) return { error: "Enter the UPI / bank transfer reference." };
      patch.refundRef = ref || null;
      extra = `Refund of ${inrFmt(amount)} sent${ref ? ` (ref ${ref})` : ""}.`;
    } else if (method === "credit") {
      if (amount < 1) return { error: "Store credit needs an amount." };
      const code = giftCode();
      await db.insert(s.giftCards).values({
        code,
        initial: amount,
        balance: amount,
        orderId: o.id,
        recipientName: o.address.name,
        recipientContact: o.email || o.address.phone,
        message: `Store credit for the return of order ${o.number}`,
        status: "active",
        expiresAt: new Date(Date.now() + 365 * 86400000),
      });
      patch.refundRef = code;
      extra = `Store credit of ${inrFmt(amount)} added as gift card ${code}, valid for a year. Use it at checkout.`;
    } else return { error: "Choose how to refund." };
    patch.refundAmount = amount;
    patch.refundMethod = method;
    event = [`Refund ${inrFmt(amount)} via ${method === "credit" ? "store credit" : method}${patch.refundRef ? " · " + patch.refundRef : ""}`, note].filter(Boolean).join(" · ");
  }

  await db.transaction(async (tx) => {
    await tx.update(s.returns).set({ status: status as typeof r.status, adminNote: note ?? r.adminNote, updatedAt: new Date(), ...patch }).where(eq(s.returns.id, r.id));
    await tx.insert(s.orderEvents).values({ orderId: o.id, status: "return_" + status, note: event });
    // Goods are back: restock, and close out the order.
    if (status === "refunded" && r.type === "return" && o.status !== "returned") {
      for (const i of o.items) if (i.productId) await release(tx, i.productId, i.variant, i.qty, "return", o.id);
      const full = (patch.refundAmount ?? 0) >= o.total;
      await tx
        .update(s.orders)
        .set({ status: "returned", paymentStatus: o.paymentStatus === "paid" && full ? "refunded" : o.paymentStatus, refundRef: patch.refundRef ?? o.refundRef, updatedAt: new Date() })
        .where(eq(s.orders.id, o.id));
      await reverseOrderValue(tx, o);
    }
  });
  await notify(returnNotice(o, r, status, [extra, status === "rejected" || !extra ? note : ""].filter(Boolean).join(" ")));
  await audit(u, "update", "return", r.id, { order: o.number, from: r.status, to: status, ...(patch.refundAmount != null ? { refund: patch.refundAmount, method: patch.refundMethod } : {}) });
  if (status === "refunded" && r.type === "return") await sendRestockAlerts(o.items.map((i) => i.productId).filter((x): x is number => !!x));
  revalidatePath("/admin/returns");
  revalidatePath(`/admin/orders/${o.number}`);
  revalidatePath(`/account/orders/${o.number}`);
  return { ok: status === "approved" && patch.pickupAwb ? `Approved. Pickup AWB ${patch.pickupAwb}.` : status === "refunded" && patch.refundAmount != null ? `Done. Refunded ${inrFmt(patch.refundAmount)}.` : "Return updated." };
}

/* ---------- back-in-stock alerts ---------- */
export async function notifyRestocked(productId: number) {
  const u = await requireStaff("products");
  const sent = await sendRestockAlerts([productId]);
  await audit(u, "notify", "stock_alert", productId, { count: sent });
  revalidatePath("/admin/alerts");
  return sent;
}

export async function markAlertsNotified(productId: number) {
  const u = await requireStaff("products");
  const db = await getDb();
  const rows = await db
    .update(s.stockAlerts)
    .set({ notifiedAt: new Date() })
    .where(and(eq(s.stockAlerts.productId, productId), sql`${s.stockAlerts.notifiedAt} is null`))
    .returning({ id: s.stockAlerts.id });
  await audit(u, "notify", "stock_alert", productId, { count: rows.length, manual: true });
  revalidatePath("/admin/alerts");
}
