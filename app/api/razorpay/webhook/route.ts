import { activateGiftCard, markOrderPaid } from "@/lib/payments";
import { verifyWebhookSignature } from "@/lib/razorpay";

/**
 * Razorpay webhook (Dashboard → Webhooks → https://<your-site>/api/razorpay/webhook,
 * events: payment.captured, order.paid; secret = RAZORPAY_WEBHOOK_SECRET).
 * A safety net for payments whose browser callback never arrived (closed tab, network drop).
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyWebhookSignature(raw, req.headers.get("x-razorpay-signature"))) return new Response("invalid signature", { status: 400 });
  let body: { event?: string; payload?: { payment?: { entity?: { id?: string; order_id?: string } } } };
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response("bad json", { status: 400 });
  }
  const pay = body.payload?.payment?.entity;
  if ((body.event === "payment.captured" || body.event === "order.paid") && pay?.order_id && pay.id) {
    const o = await markOrderPaid(pay.order_id, pay.id, "webhook");
    if (!o) await activateGiftCard({ gatewayOrderId: pay.order_id }, "A friend");
  }
  return Response.json({ ok: true });
}
