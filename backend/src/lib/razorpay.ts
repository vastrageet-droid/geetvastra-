import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Razorpay (server side). Online payments use it when both keys are set in .env.local:
 *   RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET   (and RAZORPAY_WEBHOOK_SECRET for /api/razorpay/webhook)
 * Without keys the store keeps its test-mode payment so the flow still works locally.
 */
export const razorpayOn = () => !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
export const razorpayKeyId = () => process.env.RAZORPAY_KEY_ID ?? "";

export async function createRazorpayOrder(amountRupees: number, receipt: string, notes: Record<string, string> = {}) {
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");
  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
    body: JSON.stringify({ amount: Math.round(amountRupees * 100), currency: "INR", receipt: receipt.slice(0, 40), notes }),
    cache: "no-store",
  });
  const j = (await res.json().catch(() => ({}))) as { id?: string; error?: { description?: string } };
  if (!res.ok || !j.id) throw new Error(j.error?.description ?? "Could not start the payment. Please try again.");
  return j.id;
}

function safeEqualHex(a: string, b: string) {
  const x = Buffer.from(a, "utf8");
  const y = Buffer.from(b, "utf8");
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Checks the signature Razorpay Checkout returns after a successful payment. */
export function verifyPaymentSignature(orderId: string, paymentId: string, signature: string) {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret || !orderId || !paymentId || !signature) return false;
  const expected = createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
  return safeEqualHex(expected, signature);
}

export function verifyWebhookSignature(rawBody: string, signature: string | null) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  return safeEqualHex(expected, signature);
}

export const razorpayMode = () => (!razorpayOn() ? "off" : (process.env.RAZORPAY_KEY_ID ?? "").startsWith("rzp_live_") ? "live" : "test");

/** Refunds a captured payment (full when amount is omitted). Returns the refund id. */
export async function refundPayment(paymentId: string, amountRupees?: number, notes: Record<string, string> = {}) {
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");
  const res = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refund`, {
    method: "POST",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
    body: JSON.stringify({ ...(amountRupees ? { amount: Math.round(amountRupees * 100) } : {}), speed: "normal", notes }),
    cache: "no-store",
  });
  const j = (await res.json().catch(() => ({}))) as { id?: string; error?: { description?: string } };
  if (!res.ok || !j.id) throw new Error(j.error?.description ?? "Razorpay refused the refund");
  return j.id;
}
