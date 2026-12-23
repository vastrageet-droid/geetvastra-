"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireStaff, type SessionUser } from "@/lib/auth";
import { slugify } from "@/lib/data";
import { getDb, schema as s } from "@/lib/db";
import { giftCode, type LoyaltySettings, type Tier } from "@/lib/offers";
import { normalizePhone } from "@/lib/otp";
import { giftCardNotice } from "@/lib/payments";
import { notify, resend } from "@/lib/notify";
import type { FormState } from "./auth";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const int = (fd: FormData, k: string) => {
  const v = str(fd, k);
  const n = Number(v);
  return v === "" || !Number.isFinite(n) ? null : Math.round(n);
};
const bool = (fd: FormData, k: string) => fd.get(k) === "on";

async function audit(u: SessionUser, action: string, entity: string, entityId?: string | number | null, meta?: Record<string, unknown>) {
  const db = await getDb();
  await db.insert(s.auditLog).values({ userId: u.id, userName: u.name, action, entity, entityId: entityId == null ? null : String(entityId), meta: meta ?? null });
}

/* ---------- Journal ---------- */
export async function savePost(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("homepage");
  const db = await getDb();
  const id = int(fd, "id");
  const title = str(fd, "title");
  if (title.length < 4) return { error: "Give the post a title." };
  const slug = slugify(str(fd, "slug") || title);
  if (!slug) return { error: "Enter a URL slug." };
  const clash = await db.query.posts.findFirst({ where: eq(s.posts.slug, slug), columns: { id: true } });
  if (clash && clash.id !== id) return { error: `Another post already uses /journal/${slug}.` };
  const status = str(fd, "status") === "published" ? "published" : "draft";
  const products = str(fd, "products")
    .split(/[\s,]+/)
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 12);
  const prev = id ? await db.query.posts.findFirst({ where: eq(s.posts.id, id) }) : undefined;
  const values = {
    slug,
    title: title.slice(0, 140),
    type: (str(fd, "type") === "lookbook" ? "lookbook" : "blog") as "blog" | "lookbook",
    excerpt: str(fd, "excerpt").slice(0, 300),
    body: str(fd, "body").slice(0, 40000),
    cover: str(fd, "cover").slice(0, 500),
    products,
    status: status as "draft" | "published",
    publishedAt: status === "published" ? (prev?.publishedAt ?? new Date()) : null,
  };
  if (id) await db.update(s.posts).set(values).where(eq(s.posts.id, id));
  else await db.insert(s.posts).values(values);
  await audit(u, id ? "update" : "create", "post", slug);
  revalidatePath("/journal");
  revalidatePath("/admin/journal");
  return { ok: id ? "Post saved." : "Post created." };
}

export async function deletePost(id: number) {
  const u = await requireStaff("homepage");
  await (await getDb()).delete(s.posts).where(eq(s.posts.id, id));
  await audit(u, "delete", "post", id);
  revalidatePath("/admin/journal");
  revalidatePath("/journal");
}

/* ---------- Stores ---------- */
export async function saveStore(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("homepage");
  const db = await getDb();
  const id = int(fd, "id");
  const name = str(fd, "name");
  const address = str(fd, "address");
  const city = str(fd, "city");
  if (name.length < 2 || address.length < 5 || city.length < 2) return { error: "Name, address and city are required." };
  const mapUrl = str(fd, "mapUrl");
  if (mapUrl && !/^https:\/\//.test(mapUrl)) return { error: "The map link must start with https://" };
  const values = { name: name.slice(0, 80), address: address.slice(0, 300), city: city.slice(0, 60), phone: str(fd, "phone").slice(0, 30), hours: str(fd, "hours").slice(0, 120), mapUrl, sortOrder: int(fd, "sortOrder") ?? 0, active: bool(fd, "active") };
  if (id) await db.update(s.stores).set(values).where(eq(s.stores.id, id));
  else await db.insert(s.stores).values(values);
  await audit(u, id ? "update" : "create", "store", name);
  revalidatePath("/stores");
  revalidatePath("/admin/stores");
  return { ok: "Store saved." };
}

export async function deleteStore(id: number) {
  const u = await requireStaff("homepage");
  await (await getDb()).delete(s.stores).where(eq(s.stores.id, id));
  await audit(u, "delete", "store", id);
  revalidatePath("/admin/stores");
  revalidatePath("/stores");
}

/* ---------- Gift cards ---------- */
export async function issueGiftCard(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("coupons");
  const amount = int(fd, "amount");
  if (!amount || amount < 100 || amount > 200000) return { error: "Enter an amount between ₹100 and ₹2,00,000." };
  const name = str(fd, "recipientName").slice(0, 60);
  const raw = str(fd, "recipientContact");
  const contact = raw ? (raw.includes("@") ? raw.toLowerCase() : normalizePhone(raw)) : "";
  if (raw && !contact) return { error: "Enter a valid mobile number or email, or leave it empty." };
  const months = int(fd, "months") ?? 12;
  const db = await getDb();
  let card: typeof s.giftCards.$inferSelect | undefined;
  for (let i = 0; i < 5 && !card; i++)
    [card] = await db
      .insert(s.giftCards)
      .values({ code: giftCode(), initial: amount, balance: amount, recipientName: name, recipientContact: contact ?? "", message: str(fd, "message").slice(0, 200), status: "active", expiresAt: new Date(Date.now() + Math.max(1, months) * 30 * 864e5) })
      .onConflictDoNothing()
      .returning();
  if (!card) return { error: "Please try again." };
  if (card.recipientContact && bool(fd, "send")) await notify(giftCardNotice(card, "GeetVastra"));
  await audit(u, "create", "gift_card", card.code, { amount });
  revalidatePath("/admin/gift-cards");
  return { ok: `Issued ${card.code}.` };
}

export async function setGiftCardStatus(id: number, status: "active" | "disabled") {
  const u = await requireStaff("coupons");
  await (await getDb()).update(s.giftCards).set({ status }).where(and(eq(s.giftCards.id, id), sql`${s.giftCards.status} <> 'unpaid'`));
  await audit(u, status === "active" ? "enable" : "disable", "gift_card", id);
  revalidatePath("/admin/gift-cards");
}

/* ---------- Offers & loyalty settings ---------- */
export async function saveOffers(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("coupons");
  const tiers: Tier[] = [];
  for (let i = 0; i < 6; i++) {
    const min = int(fd, `tierMin${i}`);
    const off = int(fd, `tierOff${i}`);
    if (min == null && off == null) continue;
    if (!min || !off || min <= 0 || off <= 0) return { error: `Row ${i + 1}: enter both the order value and the discount.` };
    if (off >= min) return { error: `Row ${i + 1}: the discount must be less than the order value.` };
    tiers.push({ min, off });
  }
  tiers.sort((a, b) => a.min - b.min);
  const loyalty: LoyaltySettings = {
    enabled: bool(fd, "loyaltyEnabled"),
    earnPer100: Math.max(0, Math.min(20, int(fd, "earnPer100") ?? 1)),
    welcome: Math.max(0, Math.min(5000, int(fd, "welcome") ?? 0)),
    redeemCapPercent: Math.max(1, Math.min(100, int(fd, "redeemCapPercent") ?? 20)),
    minRedeem: Math.max(0, Math.min(10000, int(fd, "minRedeem") ?? 100)),
  };
  const db = await getDb();
  for (const [key, value] of [
    ["tiers", { enabled: bool(fd, "tiersEnabled"), tiers }],
    ["loyalty", loyalty],
  ] as const)
    await db.insert(s.settings).values({ key, value }).onConflictDoUpdate({ target: s.settings.key, set: { value } });
  await audit(u, "update", "settings", "offers");
  revalidatePath("/admin/offers");
  return { ok: "Offers saved." };
}

export async function adjustPoints(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("customers");
  const userId = int(fd, "userId");
  const points = int(fd, "points");
  if (!userId || !points) return { error: "Enter the points to add (or a negative number to remove)." };
  await (await getDb()).insert(s.loyalty).values({ userId, points, reason: "adjust", note: str(fd, "note").slice(0, 120) || "Adjusted by staff" });
  await audit(u, "adjust", "points", userId, { points });
  revalidatePath(`/admin/customers/${userId}`);
  return { ok: "Points updated." };
}

/* ---------- Notifications ---------- */
export async function markNotificationSent(id: number) {
  await requireStaff("orders");
  await (await getDb()).update(s.notifications).set({ status: "sent", error: null }).where(eq(s.notifications.id, id));
  revalidatePath("/admin/notifications");
}

/** Retries a pending or failed message through its provider. */
export async function retryNotification(id: number) {
  await requireStaff("orders");
  const r = await resend(id);
  revalidatePath("/admin/notifications");
  return r;
}

/* ---------- Sales ---------- */
const istInput = (v: string) => (v ? new Date(v + ":00+05:30") : null);

export async function saveSale(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("coupons");
  const { syncSales } = await import("@/lib/sales");
  const db = await getDb();
  const id = int(fd, "id");
  const name = str(fd, "name").slice(0, 80);
  const percent = int(fd, "percent");
  const startsAt = istInput(str(fd, "startsAt"));
  const endsAt = istInput(str(fd, "endsAt"));
  if (name.length < 2) return { error: "Name the sale." };
  if (!percent || percent < 1 || percent > 90) return { error: "Discount must be 1–90%." };
  if (!startsAt || !endsAt || Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) return { error: "Set start and end." };
  if (endsAt <= startsAt) return { error: "The sale must end after it starts." };
  if (endsAt <= new Date()) return { error: "The end time is already past." };
  const scope = (["all", "categories", "products"] as const).find((x) => x === str(fd, "scope")) ?? "all";
  const categoryIds = fd.getAll("categoryIds").map(Number).filter((n) => Number.isInteger(n) && n > 0);
  const productSlugs = str(fd, "productSlugs").split(/[\s,]+/).filter(Boolean).slice(0, 300);
  if (scope === "categories" && !categoryIds.length) return { error: "Pick at least one category." };
  if (scope === "products" && !productSlugs.length) return { error: "List at least one product." };
  const values = { name, percent, startsAt, endsAt, scope, categoryIds, productSlugs, banner: str(fd, "banner").slice(0, 140) };
  if (id) {
    const cur = await db.query.sales.findFirst({ where: eq(s.sales.id, id) });
    if (!cur) return { error: "Sale not found." };
    if (cur.status === "live") {
      // a live sale's discount and products are fixed; only the end time and banner can change
      await db.update(s.sales).set({ endsAt, banner: values.banner, name }).where(eq(s.sales.id, id));
    } else if (cur.status === "ended") return { error: "This sale has ended. Create a new one." };
    else await db.update(s.sales).set(values).where(eq(s.sales.id, id));
  } else await db.insert(s.sales).values(values);
  await audit(u, id ? "update" : "create", "sale", name, { percent });
  await syncSales(true);
  revalidatePath("/admin/sales");
  return { ok: id ? "Sale saved." : "Sale created." };
}

export async function endSaleNow(id: number) {
  const u = await requireStaff("coupons");
  const { syncSales } = await import("@/lib/sales");
  const db = await getDb();
  await db.update(s.sales).set({ endsAt: new Date() }).where(and(eq(s.sales.id, id), sql`${s.sales.status} <> 'ended'`));
  await syncSales(true);
  await audit(u, "end", "sale", id);
  revalidatePath("/admin/sales");
}

export async function startSaleNow(id: number) {
  const u = await requireStaff("coupons");
  const { syncSales } = await import("@/lib/sales");
  const db = await getDb();
  await db.update(s.sales).set({ startsAt: new Date() }).where(and(eq(s.sales.id, id), eq(s.sales.status, "scheduled")));
  await syncSales(true);
  await audit(u, "start", "sale", id);
  revalidatePath("/admin/sales");
}

export async function deleteSale(id: number) {
  const u = await requireStaff("coupons");
  const db = await getDb();
  await db.delete(s.sales).where(and(eq(s.sales.id, id), sql`${s.sales.status} <> 'live'`));
  await audit(u, "delete", "sale", id);
  revalidatePath("/admin/sales");
}
