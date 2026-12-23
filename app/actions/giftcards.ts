"use server";

import { limited, TOO_MANY } from "@/lib/ratelimit";
import { and, desc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getUser } from "@/lib/auth";
import { getDb, schema as s } from "@/lib/db";
import { giftCode } from "@/lib/offers";
import { normalizePhone } from "@/lib/otp";
import { activateGiftCard } from "@/lib/payments";
import { createRazorpayOrder, razorpayKeyId, razorpayOn, verifyPaymentSignature } from "@/lib/razorpay";

const BuySchema = z.object({
  amount: z.number().int().min(1000, "Gift cards start at ₹1,000").max(100000, "Gift cards go up to ₹1,00,000"),
  recipientName: z.string().trim().min(2, "Enter the recipient's name").max(60),
  recipientContact: z.string().trim().min(5, "Enter the recipient's mobile or email").max(120),
  message: z.string().trim().max(200).default(""),
});

export type GiftPay = { key: string; orderId: string; amount: number; code: string; name: string; email: string; phone: string };

export async function buyGiftCard(input: z.input<typeof BuySchema>): Promise<{ error?: string; code?: string; pay?: GiftPay }> {
  const u = await getUser();
  if (!u) return { error: "Please verify your mobile number first" };
  const p = BuySchema.safeParse(input);
  if (!p.success) return { error: p.error.issues[0].message };
  const d = p.data;
  const contact = d.recipientContact.includes("@") ? d.recipientContact.toLowerCase() : normalizePhone(d.recipientContact);
  if (!contact || (contact.includes("@") && !z.email().safeParse(contact).success)) return { error: "Enter a valid 10-digit mobile number or email for the recipient" };
  const db = await getDb();
  const expires = new Date(Date.now() + 365 * 864e5);
  let card: typeof s.giftCards.$inferSelect | undefined;
  for (let i = 0; i < 5 && !card; i++) {
    [card] = await db
      .insert(s.giftCards)
      .values({ code: giftCode(), initial: d.amount, balance: d.amount, purchaserId: u.id, recipientName: d.recipientName, recipientContact: contact, message: d.message, status: "unpaid", expiresAt: expires })
      .onConflictDoNothing()
      .returning();
  }
  if (!card) return { error: "Please try again" };
  if (!razorpayOn()) {
    // Test mode: no gateway configured, so the card is issued straight away.
    await activateGiftCard({ id: card.id }, u.name || "A friend");
    revalidatePath("/account");
    return { code: card.code };
  }
  try {
    const rzp = await createRazorpayOrder(d.amount, card.code, { giftcard: card.code });
    await db.update(s.giftCards).set({ gatewayOrderId: rzp }).where(eq(s.giftCards.id, card.id));
    return { code: card.code, pay: { key: razorpayKeyId(), orderId: rzp, amount: d.amount, code: card.code, name: u.name, email: u.email ?? "", phone: u.phone ?? "" } };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not start the payment" };
  }
}

export async function confirmGiftCardPayment(p: { code: string; razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }): Promise<{ error?: string; ok?: boolean }> {
  const u = await getUser();
  if (!u) return { error: "Please log in" };
  const db = await getDb();
  const g = await db.query.giftCards.findFirst({ where: and(eq(s.giftCards.code, p.code), eq(s.giftCards.purchaserId, u.id)) });
  if (!g || g.gatewayOrderId !== p.razorpay_order_id) return { error: "Gift card not found" };
  if (!verifyPaymentSignature(p.razorpay_order_id, p.razorpay_payment_id, p.razorpay_signature)) return { error: "We couldn't verify this payment." };
  await activateGiftCard({ gatewayOrderId: p.razorpay_order_id }, u.name || "A friend");
  revalidatePath("/account");
  return { ok: true };
}

export async function checkGiftCard(code: string): Promise<{ error?: string; balance?: number; expires?: string }> {
  const c = String(code ?? "").trim().toUpperCase();
  if (!/^GV-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(c)) return { error: "Codes look like GV-XXXX-XXXX" };
  // stops guessing codes one after another
  if (await limited("giftcheck", 10, 900)) return { error: TOO_MANY };
  const db = await getDb();
  const g = await db.query.giftCards.findFirst({ where: eq(s.giftCards.code, c) });
  if (!g || g.status !== "active") return { error: "This gift card code isn't valid" };
  return { balance: g.balance, expires: g.expiresAt?.toISOString().slice(0, 10) };
}

export async function myGiftCards() {
  const u = await getUser();
  if (!u) return [];
  const db = await getDb();
  return db.select().from(s.giftCards).where(eq(s.giftCards.purchaserId, u.id)).orderBy(desc(s.giftCards.createdAt));
}
