import { and, desc, eq, gt, isNull, lte, ne, or, sql } from "drizzle-orm";
import { revalidatePath } from "~/http/next";
import { cookies } from "~/http/next";
import { z } from "zod";
import { randomInt } from "node:crypto";
import { getUser, ordersFromCookie, signValue } from "~/lib/auth";
import { limited, TOO_MANY } from "~/lib/ratelimit";
import { getDb, schema as s } from "@gv/db";
import { normalizePhone } from "@gv/shared/otp";
import { RETURN_REASONS } from "@gv/shared/returns";
import { pointsBalance, reverseOrderValue } from "~/lib/loyalty";
import { firstName, inr as inrFmt, notify, notifyStaff, orderPlacedNotice, orderStatusNotice, returnNotice, SITE, staffOrderAlert } from "~/lib/notify";
import { lowStockAlert, sendRestockAlerts } from "~/lib/restock";
import { isUploadUrl } from "~/lib/uploads";
import { available, release, reserve, sizeOf, tracksSizes } from "~/lib/inventory";
import { markOrderPaid } from "~/lib/payments";
import { createRazorpayOrder, razorpayKeyId, razorpayOn, refundPayment, verifyPaymentSignature } from "~/lib/razorpay";
import { serviceability } from "~/lib/delhivery";
import { getSettings, priceCart, type CartLine } from "~/lib/store";
import { validVariant } from "@gv/shared/sizes";
import type { FormState } from "./auth";

/* ---------- wishlist ---------- */
export async function toggleWishlist(productId: number): Promise<{ ok: boolean; saved?: boolean; login?: boolean }> {
  const u = await getUser();
  if (!u) return { ok: false, login: true };
  if (!Number.isInteger(productId) || productId < 1) return { ok: false };
  const db = await getDb();
  if (!(await db.query.products.findFirst({ where: eq(s.products.id, productId), columns: { id: true } }))) return { ok: false };
  const where = and(eq(s.wishlist.userId, u.id), eq(s.wishlist.productId, productId));
  const existing = await db.select().from(s.wishlist).where(where);
  if (existing.length) await db.delete(s.wishlist).where(where);
  else await db.insert(s.wishlist).values({ userId: u.id, productId });
  revalidatePath("/wishlist");
  return { ok: true, saved: !existing.length };
}

/* ---------- reviews ---------- */
export async function submitReview(_: FormState, fd: FormData): Promise<FormState> {
  const u = await getUser();
  if (!u) return { error: "Please log in to write a review" };
  const productId = Number(fd.get("productId"));
  const rating = Number(fd.get("rating"));
  const title = String(fd.get("title") ?? "").trim().slice(0, 120);
  const body = String(fd.get("body") ?? "").trim().slice(0, 2000);
  if (!(rating >= 1 && rating <= 5)) return { error: "Pick a rating from 1 to 5 stars" };
  if (body.length < 10) return { error: "Tell us a little more (at least 10 characters)" };
  if (!Number.isInteger(productId) || productId < 1) return { error: "Product not found" };
  if (await limited("review", 5, 3600, String(u.id))) return { error: TOO_MANY };
  const db = await getDb();
  const prod = await db.query.products.findFirst({ where: and(eq(s.products.id, productId), eq(s.products.status, "active")), columns: { id: true } });
  if (!prod) return { error: "Product not found" };
  const dup = await db.query.reviews.findFirst({ where: and(eq(s.reviews.productId, productId), eq(s.reviews.userId, u.id), ne(s.reviews.status, "hidden")), columns: { id: true } });
  if (dup) return { error: "You've already reviewed this piece. Thank you!" };
  await db.insert(s.reviews).values({ productId, userId: u.id, rating: Math.round(rating), title, body, status: "pending" });
  await notifyStaff({ event: "review", subject: `New ${Math.round(rating)}★ review to approve`, text: `${title || body.slice(0, 120)}`, path: "/admin/reviews" });
  return { ok: "Thank you! Your review will appear once it's approved." };
}

/* ---------- contact & newsletter ---------- */
export async function sendMessage(_: FormState, fd: FormData): Promise<FormState> {
  const p = z
    .object({ name: z.string().trim().min(2, "Please enter your name").max(80), email: z.union([z.literal(""), z.email("Check the email, or leave it empty").max(200)]), subject: z.string().trim().max(150).default(""), body: z.string().trim().min(10, "Message is too short").max(4000, "Please keep it under 4,000 characters") })
    .safeParse({ name: fd.get("name") ?? "", email: String(fd.get("email") ?? "").trim(), subject: fd.get("subject") ?? "", body: fd.get("body") ?? "" });
  if (!p.success) return { error: p.error.issues[0].message };
  const phone = normalizePhone(String(fd.get("phone") ?? ""));
  if (!phone) return { error: "Enter a valid 10-digit mobile number" };
  if (await limited("message", 5, 3600)) return { error: TOO_MANY };
  const db = await getDb();
  await db.insert(s.messages).values({ ...p.data, phone });
  await notify({
    event: "message_received",
    phone,
    email: p.data.email || null,
    optional: true,
    subject: "We have your message",
    text: `Hi ${firstName(p.data.name)}, thank you for writing to GeetVastra. A real person will reply within one working day.

Your message: "${p.data.body.slice(0, 400)}${p.data.body.length > 400 ? "…" : ""}"`,
  });
  await notifyStaff({ event: "message", subject: `Message from ${p.data.name}${p.data.subject ? ": " + p.data.subject : ""}`, text: `${p.data.name} (${[phone, p.data.email].filter(Boolean).join(", ")}) wrote:

${p.data.body}`, path: "/admin/messages" });
  return { ok: "Thanks — we'll reply within one working day." };
}

/** Joins the new-collection list. The mobile number is needed; the email is optional. */
export async function subscribe(rawPhone: string, rawEmail = ""): Promise<{ ok: boolean; message: string }> {
  const phone = normalizePhone(String(rawPhone ?? ""));
  if (!phone) return { ok: false, message: "Enter a valid 10-digit mobile number" };
  const p = z.union([z.literal(""), z.email().max(200)]).safeParse(String(rawEmail ?? "").trim().toLowerCase());
  if (!p.success) return { ok: false, message: "Check the email, or leave it empty" };
  if (await limited("subscribe", 5, 3600)) return { ok: false, message: TOO_MANY };
  const db = await getDb();
  const email = p.data || null;
  const fresh = await db.insert(s.subscribers).values({ phone }).onConflictDoNothing().returning({ id: s.subscribers.id });
  // an email already on the list with another number stays where it is
  if (email && fresh.length && !(await db.query.subscribers.findFirst({ where: eq(s.subscribers.email, email), columns: { id: true } })))
    await db.update(s.subscribers).set({ email }).where(eq(s.subscribers.id, fresh[0].id));
  if (fresh.length)
    await notify({
      event: "newsletter_welcome",
      phone,
      email,
      optional: true,
      subject: "Welcome to GeetVastra",
      text: "Thank you for joining us. You will hear about new collections, festive edits and private sales before anyone else, and never more than a few times a month.",
      cta: { label: "See the latest collection", url: `${SITE()}/shop` },
    });
  return { ok: true, message: "You're on the list. New collections reach you first." };
}

/* ---------- cart pricing preview ---------- */
export async function quoteCart(lines: CartLine[], coupon?: string | null, payment: "cod" | "online" = "online", usePoints = false, giftCode?: string | null, shippingMethod: "standard" | "express" = "standard") {
  const u = await getUser();
  const q = await priceCart(lines, coupon, payment, { userId: u?.id, usePoints, giftCode, shippingMethod });
  return {
    items: q.items.map((i) => ({
      slug: i.product.slug,
      name: i.product.name,
      unit: i.unit,
      qty: i.qty,
      stock: i.product.madeToOrder ? 99 : Math.min(99, available(i.product, i.variant)),
      sizeStock: tracksSizes(i.product) ? i.product.sizeStock : null,
      variant: i.variant,
      sizes: i.product.sizes,
      needsSize: !validVariant(i.variant, i.product.sizes, i.product.customSize),
      dispatchDays: i.product.madeToOrder ? i.product.dispatchDays : Math.min(2, i.product.dispatchDays),
    })),
    subtotal: q.subtotal,
    discount: q.discount,
    tierDiscount: q.tierDiscount,
    nextTier: q.nextTier,
    notice: q.notice,
    shipping: q.shipping,
    shippingMethod: q.shippingMethod,
    freeShipping: q.freeShipping,
    express: q.settings.shipping.expressEnabled ? { fee: q.settings.shipping.expressFee, days: q.settings.shipping.expressDays } : null,
    standardDays: q.settings.shipping.standardDays,
    tax: q.tax,
    pointsBalance: q.pointsBalance,
    pointsMax: q.pointsMax,
    pointsUsed: q.pointsUsed,
    giftCard: q.giftCard?.code ?? null,
    giftCardAmount: q.giftCardAmount,
    giftCardError: q.giftCardError,
    total: q.total,
    coupon: q.coupon?.code ?? null,
    couponError: q.couponError,
    problems: q.problems,
    codEnabled: q.settings.shipping.codEnabled,
    freeAbove: q.settings.shipping.freeAbove,
    loyaltyOn: q.settings.loyalty.enabled,
    razorpay: razorpayOn(),
  };
}

/* ---------- checkout ---------- */
const AddressSchema = z.object({
  name: z.string().trim().min(2, "Enter the recipient's name"),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a 10-digit Indian mobile number"),
  line1: z.string().trim().min(4, "Enter the street address"),
  line2: z.string().trim().optional(),
  city: z.string().trim().min(2, "Enter the city"),
  state: z.string().trim().min(2, "Enter the state"),
  pincode: z.string().trim().regex(/^\d{6}$/, "Enter a 6-digit pincode"),
});

const OrderSchema = z.object({
  email: z.union([z.literal(""), z.email("Enter a valid email")]).default(""),
  gift: z.object({ wrap: z.boolean(), message: z.string().trim().max(200) }).optional(),
  address: AddressSchema,
  lines: z.array(z.object({ slug: z.string(), qty: z.number().int().min(1).max(10), variant: z.string().nullish(), bundle: z.string().nullish() })).min(1, "Your cart is empty"),
  coupon: z.string().nullish(),
  payment: z.enum(["cod", "online"]),
  saveAddress: z.boolean().optional(),
  usePoints: z.boolean().optional(),
  giftCode: z.string().trim().max(20).nullish(),
  shippingMethod: z.enum(["standard", "express"]).default("standard"),
});

export type PayInfo = { key: string; orderId: string; amount: number; number: string; name: string; email: string; phone: string };

export async function placeOrder(input: z.input<typeof OrderSchema>): Promise<{ error?: string; number?: string; pay?: PayInfo }> {
  const parsed = OrderSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const u = await getUser();
  if (!u) return { error: "Please verify your mobile number to place the order" };
  if (await limited("order", 10, 600, String(u.id))) return { error: TOO_MANY };
  const q = await priceCart(d.lines, d.coupon, d.payment, { userId: u.id, usePoints: d.usePoints, giftCode: d.giftCode, shippingMethod: d.shippingMethod });
  if (q.problems.length) return { error: q.problems.join(". ") };
  if (q.couponError) return { error: q.couponError };
  if (q.giftCardError) return { error: q.giftCardError };
  // Online payments go through Razorpay when it is configured; nothing to collect when points / gift card cover it all.
  const gateway = d.payment === "online" && q.total > 0 && razorpayOn();
  if (d.payment === "cod" && !q.settings.shipping.codEnabled) return { error: "Cash on delivery is not available right now" };

  const db = await getDb();
  const A = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const number = "GV-" + Array.from({ length: 8 }, () => A[randomInt(A.length)]).join("");
  let placed: typeof s.orders.$inferSelect | undefined;
  try {
    await db.transaction(async (tx) => {
      if (q.pointsUsed > 0) {
        if ((await pointsBalance(tx, u.id)) < q.pointsUsed) throw new Error("Your points balance changed. Please review your order again.");
      }
      if (q.giftCard && q.giftCardAmount > 0) {
        const g = await tx
          .update(s.giftCards)
          .set({ balance: sql`${s.giftCards.balance} - ${q.giftCardAmount}` })
          .where(and(eq(s.giftCards.code, q.giftCard.code), eq(s.giftCards.status, "active"), sql`${s.giftCards.balance} >= ${q.giftCardAmount}`))
          .returning({ id: s.giftCards.id });
        if (!g.length) throw new Error("Your gift card balance changed. Please review your order again.");
      }
      const paid = q.total === 0 || (d.payment === "online" && !gateway);
      const [o] = await tx
        .insert(s.orders)
        .values({
          number,
          userId: u.id,
          email: (d.email || u.email || "").toLowerCase(),
          address: d.address,
          subtotal: q.subtotal,
          discount: q.discount,
          tierDiscount: q.tierDiscount,
          pointsUsed: q.pointsUsed,
          giftCardCode: q.giftCard && q.giftCardAmount > 0 ? q.giftCard.code : null,
          giftCardAmount: q.giftCardAmount,
          shipping: q.shipping,
          shippingMethod: q.shippingMethod,
          tax: q.tax,
          total: q.total,
          couponCode: q.coupon?.code ?? null,
          paymentMethod: d.payment,
          giftWrap: !!d.gift?.wrap,
          giftMessage: d.gift?.wrap && d.gift.message ? d.gift.message : null,
          paymentStatus: paid ? "paid" : "pending",
          status: paid ? "confirmed" : "pending",
        })
        .returning();
      // reserve ready-to-ship stock atomically (made-to-order is stitched after the order)
      for (const i of q.items) if (!(await reserve(tx, i.product, i.variant, i.qty, o.id))) throw new Error(`${i.product.name}${sizeOf(i.variant) ? " in size " + sizeOf(i.variant) : ""} just sold out`);
      await tx.insert(s.orderItems).values(q.items.map((i) => ({ orderId: o.id, productId: i.product.id, name: i.product.name, variant: i.variant, price: i.unit, qty: i.qty, color: i.product.colors.body })));
      await tx.insert(s.orderEvents).values([
        { orderId: o.id, status: "pending", note: "Order placed" },
        ...(paid ? [{ orderId: o.id, status: "confirmed", note: q.total === 0 ? "Paid with points / gift card" : "Payment received (test mode)" }] : []),
      ]);
      if (q.pointsUsed > 0) await tx.insert(s.loyalty).values({ userId: u.id, points: -q.pointsUsed, reason: "redeemed", orderId: o.id, note: `Used on ${number}` });
      placed = o;
      if (q.coupon) {
        const c = await tx
          .update(s.coupons)
          .set({ used: sql`${s.coupons.used} + 1` })
          .where(and(eq(s.coupons.id, q.coupon.id), or(isNull(s.coupons.usageLimit), sql`${s.coupons.used} < ${s.coupons.usageLimit}`)))
          .returning({ id: s.coupons.id });
        if (!c.length) throw new Error("This coupon has just been fully used. Please remove it and try again.");
      }
      if (!u.name) await tx.update(s.users).set({ name: d.address.name }).where(eq(s.users.id, u.id));
      if (d.email && !u.email) {
        const taken = await tx.select({ id: s.users.id }).from(s.users).where(eq(s.users.email, d.email.toLowerCase()));
        if (!taken.length) await tx.update(s.users).set({ email: d.email.toLowerCase() }).where(eq(s.users.id, u.id));
      }
      if (d.saveAddress) {
        const has = await tx.select({ id: s.addresses.id }).from(s.addresses).where(eq(s.addresses.userId, u.id));
        await tx.insert(s.addresses).values({ userId: u.id, ...d.address, line2: d.address.line2 || null, isDefault: has.length === 0 });
      }
      await tx.insert(s.events).values({ type: "purchase", userId: u.id, meta: { number, total: q.total } });
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not place the order" };
  }
  // let a guest see their confirmation page
  const jar = await cookies();
  const mine = ordersFromCookie(jar.get("gv_orders")?.value).slice(-9);
  jar.set("gv_orders", [...mine, number].map((n) => `${n}.${signValue(n)}`).join(","), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30 });
  revalidatePath("/account/orders");
  if (!placed) return { number };
  await lowStockAlert(q.items.map((i) => ({ productId: i.product.id, qty: i.qty })));
  if (gateway) {
    const pay = await startPayment(number);
    if ("error" in pay) return { number, error: pay.error };
    return { number, pay };
  }
  await notify(orderPlacedNotice(placed, placed.paymentStatus === "paid"));
  await staffOrderAlert({ ...placed, items: q.items.map((i) => ({ name: i.product.name, variant: i.variant ?? null, qty: i.qty })) });
  return { number };
}

/** Creates (or re-uses) the Razorpay order for an unpaid online order. Also used by "Pay now" on the order page. */
export async function startPayment(number: string): Promise<PayInfo | { error: string }> {
  const u = await getUser();
  if (!u) return { error: "Please log in" };
  if (!razorpayOn()) return { error: "Online payment is not set up yet" };
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: and(eq(s.orders.number, number), eq(s.orders.userId, u.id)) });
  if (!o) return { error: "Order not found" };
  if (o.paymentStatus === "paid") return { error: "This order is already paid" };
  if (["cancelled", "returned"].includes(o.status)) return { error: "This order was cancelled" };
  let rzp = o.gatewayOrderId;
  if (!rzp) {
    try {
      rzp = await createRazorpayOrder(o.total, o.number, { order: o.number });
    } catch (e) {
      return { error: e instanceof Error ? e.message : "Could not start the payment" };
    }
    await db.update(s.orders).set({ gatewayOrderId: rzp, paymentMethod: "online" }).where(eq(s.orders.id, o.id));
  }
  return { key: razorpayKeyId(), orderId: rzp, amount: o.total, number: o.number, name: o.address.name, email: o.email, phone: o.address.phone };
}

export async function confirmPayment(p: { number: string; razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }): Promise<{ error?: string; ok?: boolean }> {
  const u = await getUser();
  if (!u) return { error: "Please log in" };
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: and(eq(s.orders.number, p.number), eq(s.orders.userId, u.id)) });
  if (!o || o.gatewayOrderId !== p.razorpay_order_id) return { error: "Order not found" };
  if (!verifyPaymentSignature(p.razorpay_order_id, p.razorpay_payment_id, p.razorpay_signature)) return { error: "We couldn't verify this payment. If money was deducted it will be refunded automatically." };
  await markOrderPaid(p.razorpay_order_id, p.razorpay_payment_id, "checkout");
  revalidatePath(`/account/orders/${p.number}`);
  return { ok: true };
}


export async function cancelOrder(number: string): Promise<{ error?: string }> {
  const u = await getUser();
  if (!u) return { error: "Please log in" };
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: and(eq(s.orders.number, number), eq(s.orders.userId, u.id)), with: { items: true } });
  if (!o) return { error: "Order not found" };
  if (!["pending", "confirmed"].includes(o.status)) return { error: "This order has already been packed and can't be cancelled online. Please contact us." };
  // Paid online through Razorpay: send the money back now. If that fails, the order stays "paid"
  // and shows up in the admin's refund panel instead of being wrongly marked refunded.
  let refundRef: string | null = null;
  let refundNote = "";
  if (o.paymentStatus === "paid" && o.paymentMethod === "online" && o.paymentRef && razorpayOn() && o.total > 0) {
    try {
      refundRef = await refundPayment(o.paymentRef, o.total, { order: o.number, reason: "cancelled by customer" });
      refundNote = ` · Refund ${refundRef} started, reaches you in 5–7 working days`;
    } catch {
      refundNote = " · Refund will be processed by our team within 2 working days";
    }
  }
  const gatewayPaid = o.paymentStatus === "paid" && !!o.paymentRef && razorpayOn();
  const payStatus = o.paymentStatus !== "paid" ? "failed" : gatewayPaid && !refundRef ? "paid" : "refunded";
  await db.transaction(async (tx) => {
    await tx.update(s.orders).set({ status: "cancelled", paymentStatus: payStatus, refundRef: refundRef ?? o.refundRef, updatedAt: new Date() }).where(eq(s.orders.id, o.id));
    await tx.insert(s.orderEvents).values({ orderId: o.id, status: "cancelled", note: "Cancelled by customer" + refundNote });
    for (const i of o.items) if (i.productId) await release(tx, i.productId, i.variant, i.qty, "cancel", o.id);
    await reverseOrderValue(tx, o);
  });
  const n = orderStatusNotice(o, "cancelled");
  if (n) await notify(n);
  await notifyStaff({ event: "order_cancelled", orderId: o.id, subject: `Order ${o.number} cancelled by the customer`, text: `${o.address.name} cancelled order ${o.number} (${inrFmt(o.total)}, ${o.paymentMethod === "cod" ? "COD" : "prepaid"}).${refundNote}`, path: `/admin/orders/${o.number}` });
  await sendRestockAlerts(o.items.map((i) => i.productId).filter((x): x is number => !!x));
  revalidatePath(`/account/orders/${number}`);
  return {};
}

/* ---------- addresses ---------- */
export async function saveAddress(_: FormState, fd: FormData): Promise<FormState> {
  const u = await getUser();
  if (!u) return { error: "Please log in" };
  const p = AddressSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const db = await getDb();
  const id = Number(fd.get("id") || 0);
  const isDefault = fd.get("isDefault") === "on";
  if (isDefault) await db.update(s.addresses).set({ isDefault: false }).where(eq(s.addresses.userId, u.id));
  const values = { ...p.data, line2: p.data.line2 || null, isDefault };
  if (id) await db.update(s.addresses).set(values).where(and(eq(s.addresses.id, id), eq(s.addresses.userId, u.id)));
  else await db.insert(s.addresses).values({ userId: u.id, ...values });
  revalidatePath("/account/addresses");
  return { ok: "Address saved" };
}

export async function deleteAddress(id: number) {
  const u = await getUser();
  if (!u) return;
  const db = await getDb();
  await db.delete(s.addresses).where(and(eq(s.addresses.id, id), eq(s.addresses.userId, u.id)));
  revalidatePath("/account/addresses");
}

/* ---------- offers shown at checkout ---------- */
export async function listOffers() {
  const db = await getDb();
  const now = new Date();
  const rows = await db
    .select()
    .from(s.coupons)
    .where(
      and(
        eq(s.coupons.active, true),
        eq(s.coupons.public, true),
        or(isNull(s.coupons.startsAt), lte(s.coupons.startsAt, now)),
        or(isNull(s.coupons.expiresAt), gt(s.coupons.expiresAt, now)),
        or(isNull(s.coupons.usageLimit), sql`${s.coupons.used} < ${s.coupons.usageLimit}`),
      ),
    )
    .orderBy(s.coupons.minOrder)
    .limit(6);
  const inr = (n: number) => "₹" + n.toLocaleString("en-IN");
  return rows.map((c) => ({
    code: c.code,
    minOrder: c.minOrder,
    label:
      c.description ||
      (c.type === "shipping" ? "Free shipping" : c.type === "percent" ? `${c.value}% off${c.maxDiscount ? ` (up to ${inr(c.maxDiscount)})` : ""}` : `${inr(c.value)} off`) +
        (c.appliesTo !== "all" ? " on selected styles" : "") +
        (c.firstOrderOnly ? " · first order" : "") +
        (c.minOrder ? ` above ${inr(c.minOrder)}` : ""),
  }));
}

/* ---------- delivery estimate on the product page ---------- */
export async function checkPincode(pin: string, stitchDays = 0): Promise<{ ok: boolean; message: string; cod?: boolean; date?: string }> {
  if (!/^[1-9]\d{5}$/.test(String(pin))) return { ok: false, message: "Enter a valid 6-digit pincode" };
  if (await limited("pincode", 40, 600)) return { ok: false, message: TOO_MANY };
  const { shipping } = await getSettings();
  // Metro hubs (Delhi, Mumbai, Bengaluru, Chennai, Kolkata, Hyderabad) ship faster; the north-east and J&K take longer.
  const metro = /^(11|40|56|60|70|50)/.test(pin);
  const remote = /^(78|79|19)/.test(pin);
  const extra = Math.max(0, Math.min(30, Math.floor(stitchDays) || 0));
  // Real Delhivery coverage when connected; the delivery time stays a pincode-zone estimate.
  const live = await serviceability(pin);
  if (live && !live.serviceable) return { ok: false, message: "Sorry, Delhivery doesn't deliver to this pincode yet. WhatsApp us and we'll arrange it." };
  const days = metro ? 3 : remote ? 9 : 5;
  const d = new Date(Date.now() + (days + extra) * 86400000);
  if (d.getDay() === 0) d.setDate(d.getDate() + 1); // no Sunday deliveries
  const date = d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
  const cod = shipping.codEnabled && (live?.serviceable ? live.cod : !remote);
  const fast = shipping.expressEnabled ? ` · Express ${shipping.expressDays}–${shipping.expressDays + 1} days after dispatch` : "";
  return { ok: true, date, cod, message: `Delivery by ${date}${cod ? " · Cash on delivery available" : " · Prepaid only for this pincode"}${fast}` };
}

/* ---------- back-in-stock alerts ---------- */
export async function notifyWhenBack(productId: number, contact: string): Promise<{ ok?: boolean; error?: string }> {
  if (await limited("stock-alert", 10, 3600)) return { error: TOO_MANY };
  const u = await getUser();
  const c = String(contact ?? "").trim().slice(0, 200);
  const phone = normalizePhone(c);
  const email = z.email().safeParse(c.toLowerCase()).success ? c.toLowerCase() : null;
  const value = phone ?? email ?? (c ? null : u?.phone || u?.email || null);
  if (!value) return { error: "Enter your mobile number or email" };
  const db = await getDb();
  const p = await db.query.products.findFirst({ where: eq(s.products.id, productId) });
  if (!p) return { error: "Product not found" };
  const dup = await db
    .select({ id: s.stockAlerts.id })
    .from(s.stockAlerts)
    .where(and(eq(s.stockAlerts.productId, productId), eq(s.stockAlerts.contact, value), isNull(s.stockAlerts.notifiedAt)));
  if (!dup.length) await db.insert(s.stockAlerts).values({ productId, contact: value, userId: u?.id ?? null });
  return { ok: true };
}

/* ---------- reviews: "was this helpful?" (one vote per review per browser) ---------- */
export async function markHelpful(reviewId: number): Promise<{ helpful?: number }> {
  const jar = await cookies();
  const voted = (jar.get("gv_helpful")?.value ?? "").split(",").filter(Boolean);
  if (voted.includes(String(reviewId)) || !Number.isInteger(reviewId)) return {};
  if (await limited("helpful", 30, 3600)) return {};
  const db = await getDb();
  const [r] = await db
    .update(s.reviews)
    .set({ helpful: sql`${s.reviews.helpful} + 1` })
    .where(and(eq(s.reviews.id, reviewId), eq(s.reviews.status, "approved")))
    .returning({ helpful: s.reviews.helpful });
  if (!r) return {};
  jar.set("gv_helpful", [...voted, reviewId].slice(-200).join(","), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  return { helpful: r.helpful };
}

/* ---------- returns & exchanges ---------- */
export async function requestReturn(_: FormState, fd: FormData): Promise<FormState> {
  const u = await getUser();
  if (!u) return { error: "Please log in" };
  const number = String(fd.get("number") ?? "");
  const p = z
    .object({ type: z.enum(["return", "exchange"]), reason: z.enum(RETURN_REASONS, "Pick a reason"), details: z.string().trim().max(1000).default("") })
    .safeParse({ type: fd.get("type"), reason: fd.get("reason"), details: fd.get("details") ?? "" });
  if (!p.success) return { error: p.error.issues[0].message };
  const photos = [...new Set(fd.getAll("photos").map(String))].filter(isUploadUrl).slice(0, 4);
  if (p.data.reason === "Damaged or defective" && !photos.length) return { error: "Please add a photo of the damage so we can sort it quickly" };
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: and(eq(s.orders.number, number), eq(s.orders.userId, u.id)), with: { events: true } });
  if (!o) return { error: "Order not found" };
  if (o.status !== "delivered") return { error: "Returns open once your order is delivered" };
  const { returns } = await getSettings();
  if (!returns.enabled) return { error: "Online returns are paused. Please contact us." };
  const deliveredAt = [...o.events].reverse().find((e) => e.status === "delivered")?.createdAt ?? o.updatedAt;
  if (Date.now() - deliveredAt.getTime() > returns.days * 86400000) return { error: `The ${returns.days}-day return window for this order has closed` };
  const open = await db.select({ id: s.returns.id }).from(s.returns).where(and(eq(s.returns.orderId, o.id), ne(s.returns.status, "rejected")));
  if (open.length) return { error: "A return request already exists for this order" };
  await db.insert(s.returns).values({ orderId: o.id, userId: u.id, ...p.data, photos });
  await db.insert(s.orderEvents).values({ orderId: o.id, status: "return_requested", note: `${p.data.type === "exchange" ? "Exchange" : "Return"} requested: ${p.data.reason}` });
  await notify(returnNotice(o, p.data, "requested"));
  await notifyStaff({
    event: "return_requested",
    orderId: o.id,
    subject: `${p.data.type === "exchange" ? "Exchange" : "Return"} request on ${o.number}`,
    text: `${o.address.name} wants to ${p.data.type} order ${o.number} (${inrFmt(o.total)}). Reason: ${p.data.reason}.${p.data.details ? ` "${p.data.details}"` : ""}${photos.length ? ` ${photos.length} photo${photos.length > 1 ? "s" : ""} attached.` : ""}`,
    path: "/admin/returns",
  });
  revalidatePath(`/account/orders/${number}`);
  revalidatePath("/account/returns");
  return { ok: "Request received. We will review it within 1 working day and arrange a pickup." };
}

export async function myReturns() {
  const u = await getUser();
  if (!u) return [];
  const db = await getDb();
  return db
    .select({ r: s.returns, number: s.orders.number, total: s.orders.total })
    .from(s.returns)
    .innerJoin(s.orders, eq(s.orders.id, s.returns.orderId))
    .where(eq(s.returns.userId, u.id))
    .orderBy(desc(s.returns.createdAt));
}
