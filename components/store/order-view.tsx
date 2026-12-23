import { and, desc, eq, ne } from "drizzle-orm";
import { ExternalLink, Gift, Truck } from "lucide-react";
import { inr } from "@/lib/data";
import { getDb, schema as s, type schema } from "@/lib/db";
import { razorpayOn } from "@/lib/razorpay";
import { PayNow } from "./pay-now";

type Order = typeof schema.orders.$inferSelect & { items: (typeof schema.orderItems.$inferSelect)[]; events: (typeof schema.orderEvents.$inferSelect)[] };

const STEPS = ["pending", "confirmed", "packed", "shipped", "delivered"] as const;
const LABEL: Record<string, string> = { pending: "Placed", confirmed: "Confirmed", packed: "Packed", shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled", returned: "Returned", return_requested: "Return requested", return_approved: "Return approved", return_picked_up: "Picked up", return_refunded: "Refunded", return_rejected: "Return declined" };

export function StatusBadge({ status, payment = false }: { status: string; payment?: boolean }) {
  const c: Record<string, string> = {
    pending: "bg-[#FEF3C7] text-[#92400E]",
    confirmed: "bg-[#DBEAFE] text-[#1E40AF]",
    packed: "bg-[#E0E7FF] text-[#3730A3]",
    shipped: "bg-[#EDE9FE] text-[#5B21B6]",
    delivered: "bg-[#DCFCE7] text-[#166534]",
    cancelled: "bg-[#FEE2E2] text-[#991B1B]",
    returned: "bg-[#F2EBE0] text-[#3F2A2C]",
    paid: "bg-[#DCFCE7] text-[#166534]",
    failed: "bg-[#FEE2E2] text-[#991B1B]",
    refunded: "bg-[#F2EBE0] text-[#3F2A2C]",
    return_requested: "bg-[#FFEDD5] text-[#9A3412]",
    return_approved: "bg-[#FFEDD5] text-[#9A3412]",
    return_picked_up: "bg-[#FFEDD5] text-[#9A3412]",
    return_refunded: "bg-[#F2EBE0] text-[#3F2A2C]",
    return_rejected: "bg-[#FEE2E2] text-[#991B1B]",
  };
  return <span className={"inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize " + (c[status] ?? "bg-black/5")}>{(payment ? null : LABEL[status]) ?? status}</span>;
}

export async function OrderView({ o, owner = false }: { o: Order; owner?: boolean }) {
  const sh = await (await getDb()).query.shipments.findFirst({ where: and(eq(s.shipments.orderId, o.id), ne(s.shipments.status, "cancelled")), orderBy: desc(s.shipments.id) });
  const unpaid = o.paymentMethod === "online" && o.paymentStatus !== "paid" && o.paymentStatus !== "refunded" && o.total > 0 && o.status !== "cancelled" && o.status !== "returned";
  const stopped = o.status === "cancelled" || o.status === "returned";
  const at = STEPS.indexOf(o.status as (typeof STEPS)[number]);
  return (
    <div className="grid gap-6 md:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        <div className="card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-lg font-bold">Order {o.number}</p>
            <StatusBadge status={o.status} />
          </div>
          <p className="text-xs text-[#6E5C57]">Placed {o.createdAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p>
          {!stopped ? (
            <ol className="mt-6 grid grid-cols-5 gap-1">
              {STEPS.map((s, i) => (
                <li key={s} className="text-center">
                  <div className={"mx-auto h-1.5 rounded-full " + (i <= at ? "bg-[#5A1A2B]" : "bg-black/10")} />
                  <p className={"mt-2 text-[11px] font-semibold " + (i <= at ? "text-[#2B1018]" : "text-[#A2918B]")}>{LABEL[s]}</p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-4 rounded-xl bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]">This order was {o.status}.{o.paymentStatus === "refunded" ? " Your refund has been initiated." : ""}</p>
          )}
          {sh && sh.awb ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FAF6EF] px-4 py-3 text-sm" data-testid="shipment-info">
              <span className="inline-flex items-center gap-2">
                <Truck size={16} className="text-[#5A1A2B]" aria-hidden />
                <span>
                  {sh.courier || "Courier"} · AWB <b className="font-mono">{sh.awb}</b>
                  {sh.lastEvent && <span className="block text-xs text-[#6E5C57]">{sh.lastEvent}</span>}
                </span>
              </span>
              {sh.trackingUrl && (
                <a href={sh.trackingUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-[#5A1A2B]">
                  Track shipment <ExternalLink size={13} aria-hidden />
                </a>
              )}
            </div>
          ) : (
            o.tracking && (
              <p className="mt-4 text-sm">
                Tracking number: <b className="font-mono">{o.tracking}</b>
              </p>
            )
          )}
        </div>
        <div className="card">
          <p className="mb-3 font-bold">Items</p>
          <ul className="divide-y divide-black/5">
            {o.items.map((i) => (
              <li key={i.id} className="flex items-center gap-3 py-3 text-sm">
                <span className="h-12 w-10 shrink-0 rounded-lg" style={{ background: i.color ?? "#ddd" }} />
                <div className="flex-1">
                  <p className="font-semibold">{i.name}</p>
                  <p className="text-xs text-[#6E5C57]">
                    {i.variant ? `${i.variant} · ` : ""}Qty {i.qty}
                  </p>
                </div>
                <span className="font-semibold">{inr(i.price * i.qty)}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="card">
          <p className="mb-3 font-bold">Timeline</p>
          <ol className="space-y-3 border-l-2 border-black/10 pl-4 text-sm">
            {[...o.events].reverse().map((e) => (
              <li key={e.id}>
                <StatusBadge status={e.status} /> <span className="ml-1 text-xs text-[#A2918B]">{e.createdAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</span>
                {e.note && <p className="mt-0.5 text-[#58423F]">{e.note}</p>}
              </li>
            ))}
          </ol>
        </div>
      </div>
      <div className="space-y-4">
        <div className="card text-sm">
          <p className="mb-2 font-bold">Payment</p>
          <div className="space-y-1 text-[#58423F]">
            <div className="flex justify-between"><span>Subtotal</span><span>{inr(o.subtotal)}</span></div>
            {o.discount > 0 && <div className="flex justify-between text-[#15803D]"><span>Discount {o.couponCode ? `(${o.couponCode})` : ""}</span><span>−{inr(o.discount)}</span></div>}
            {o.tierDiscount > 0 && <div className="flex justify-between text-[#15803D]"><span>Order offer</span><span>−{inr(o.tierDiscount)}</span></div>}
            <div className="flex justify-between"><span>Shipping{o.shippingMethod === "express" ? " (express)" : ""}</span><span>{o.shipping ? inr(o.shipping) : "Free"}</span></div>
            {o.tax > 0 && <div className="flex justify-between"><span>Tax</span><span>{inr(o.tax)}</span></div>}
            {o.pointsUsed > 0 && <div className="flex justify-between text-[#15803D]"><span>Points</span><span>−{inr(o.pointsUsed)}</span></div>}
            {o.giftCardCode && <div className="flex justify-between text-[#15803D]"><span>Gift card {o.giftCardCode}</span><span>{o.giftCardAmount > 0 ? "−" + inr(o.giftCardAmount) : "returned"}</span></div>}
          </div>
          <div className="mt-2 flex justify-between border-t border-black/10 pt-2 text-base font-bold"><span>Total</span><span>{inr(o.total)}</span></div>
          <p className="mt-3 flex items-center justify-between text-xs">
            <span>{o.paymentMethod === "cod" ? "Cash on delivery" : o.total === 0 ? "Points / gift card" : "Online payment"}</span>
            <StatusBadge status={o.paymentStatus} payment />
          </p>
          {unpaid && (
            <div className="mt-3 rounded-xl bg-[#FBF4E6] p-3 text-xs text-[#92400E]">
              Your payment isn&apos;t complete yet. We&apos;ll start stitching once it is received.
              {owner && razorpayOn() && <PayNow number={o.number} amount={o.total} />}
            </div>
          )}
        </div>
        <div className="card text-sm">
          <p className="mb-2 font-bold">Delivering to</p>
          <p className="font-semibold">{o.address.name}</p>
          <p className="text-[#58423F]">
            {o.address.line1}
            {o.address.line2 ? `, ${o.address.line2}` : ""}
            <br />
            {o.address.city}, {o.address.state} {o.address.pincode}
          </p>
          <p className="mt-1 text-[#58423F]">{o.address.phone}</p>
          {o.email && <p className="text-[#58423F]">{o.email}</p>}
        </div>
        {o.giftWrap && (
          <div className="card text-sm">
            <p className="mb-1 flex items-center gap-1.5 font-bold"><Gift size={15} aria-hidden /> Gift wrapped</p>
            <p className="text-[#58423F]">{o.giftMessage ? <>Card message: “{o.giftMessage}”</> : "No card message"}</p>
          </div>
        )}
      </div>
    </div>
  );
}
