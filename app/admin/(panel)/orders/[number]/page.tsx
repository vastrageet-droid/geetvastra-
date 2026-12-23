import { ArrowLeft, ArrowRight, Printer, Truck } from "lucide-react";
import { desc, eq } from "drizzle-orm";
import { cancelShipmentAction, refreshTracking, refundOrder, shipManually, shipWithDelhivery } from "@/app/actions/shipping";
import { razorpayOn } from "@/lib/razorpay";
import { delhiveryOn } from "@/lib/delhivery";
import Link from "next/link";
import { notFound } from "next/navigation";
import { updateOrder } from "@/app/actions/admin";
import { ActionForm } from "@/components/admin/ui";
import { OrderView } from "@/components/store/order-view";
import { can, requireStaff } from "@/lib/auth";
import { getDb, schema as s } from "@/lib/db";
import { ORDER_STATUSES } from "@/lib/permissions";

export default async function Page({ params }: { params: Promise<{ number: string }> }) {
  const u = await requireStaff("orders");
  const { number } = await params;
  const o = await (await getDb()).query.orders.findFirst({ where: eq(s.orders.number, number), with: { items: true, events: true, user: true } });
  if (!o) notFound();
  const dead = o.status === "cancelled" || o.status === "returned";
  const db = await getDb();
  const shipments = await db.query.shipments.findMany({ where: eq(s.shipments.orderId, o.id), orderBy: desc(s.shipments.id) });
  const active = shipments.find((x) => x.status !== "cancelled");
  const weight = (await Promise.all(o.items.map(async (i) => (i.productId ? ((await db.query.products.findFirst({ where: eq(s.products.id, i.productId), columns: { weightGrams: true } }))?.weightGrams ?? 800) : 800) * i.qty))).reduce((a, b) => a + b, 0);
  const dl = delhiveryOn();
  const gatewayRefund = o.paymentMethod === "online" && !!o.paymentRef && razorpayOn();
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/admin/orders" className="text-sm text-[#6E5C57]">
            <ArrowLeft size={14} className="inline-block -mt-0.5" aria-hidden /> Orders
          </Link>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight">{o.number}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/admin/orders/${o.number}/slip`} target="_blank" className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-black/10 hover:bg-white">
            <Printer size={14} aria-hidden /> Packing slip
          </Link>
        {o.user && can(u, "customers") && (
          <Link href={`/admin/customers/${o.user.id}`} className="rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-black/10 hover:bg-white">
            Customer: {o.user.name} <ArrowRight size={14} className="inline-block -mt-0.5" aria-hidden />
          </Link>
        )}
        </div>
      </div>
      {!dead && (
        <section className="card" data-testid="shipment-panel">
          <p className="mb-1 flex items-center gap-2 text-lg font-bold">
            <Truck size={18} className="text-[#5A1A2B]" aria-hidden /> Shipment
          </p>
          <p className="mb-4 text-xs text-[#6E5C57]">
            {o.shippingMethod === "express" ? "Customer chose EXPRESS delivery. " : "Standard delivery. "}
            Parcel weight about {(weight / 1000).toFixed(1)} kg · {o.paymentMethod === "cod" && o.paymentStatus !== "paid" ? `collect ${"₹" + o.total.toLocaleString("en-IN")} on delivery` : "prepaid"}
          </p>
          {active ? (
            <div className="space-y-3">
              <div className="grid gap-2 rounded-xl bg-[#FAF6EF] p-4 text-sm sm:grid-cols-4">
                <p><span className="block text-xs text-[#6E5C57]">Courier</span><b>{active.courier || "—"}</b></p>
                <p><span className="block text-xs text-[#6E5C57]">AWB</span><b className="font-mono">{active.awb || "pending"}</b></p>
                <p><span className="block text-xs text-[#6E5C57]">Status</span><b className="capitalize">{active.status.replace(/_/g, " ")}</b></p>
                <p><span className="block text-xs text-[#6E5C57]">Via</span><b className="capitalize">{active.provider}</b></p>
                {active.lastEvent && <p className="text-xs text-[#6E5C57] sm:col-span-4">{active.lastEvent}</p>}
              </div>
              <div className="flex flex-wrap gap-3 text-sm">
                {active.trackingUrl && <a href={active.trackingUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#5A1A2B]">Tracking page</a>}
                {active.labelUrl && <a href={active.labelUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#5A1A2B]">Shipping label (PDF)</a>}
              </div>
              <div className="flex flex-wrap gap-3">
                {active.provider === "delhivery" && (
                  <ActionForm action={refreshTracking} submit="Refresh tracking">
                    <input type="hidden" name="shipmentId" value={active.id} />
                  </ActionForm>
                )}
                <ActionForm action={cancelShipmentAction} submit="Cancel shipment">
                  <input type="hidden" name="shipmentId" value={active.id} />
                </ActionForm>
              </div>
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-2">
              <ActionForm action={shipWithDelhivery} submit="Book with Delhivery" className="rounded-xl ring-1 ring-black/10 p-4">
                <input type="hidden" name="number" value={o.number} />
                <p className="font-semibold">Delhivery</p>
                <p className="mb-3 text-xs text-[#6E5C57]">{dl ? `Creates the shipment (${o.shippingMethod === "express" ? "Express" : "Surface"}), gets the AWB, books the pickup and makes the label.` : "Not connected yet. Add DELHIVERY_TOKEN to .env.local. Until then, book in the Delhivery panel and enter the AWB on the right."}</p>
                <label>
                  <span className="label">Weight (grams)</span>
                  <input name="weight" type="number" min={100} defaultValue={weight} className="input" />
                </label>
              </ActionForm>
              <ActionForm action={shipManually} submit="Mark shipped" className="rounded-xl ring-1 ring-black/10 p-4">
                <input type="hidden" name="number" value={o.number} />
                <p className="font-semibold">Booked elsewhere</p>
                <p className="mb-3 text-xs text-[#6E5C57]">Delhivery, DTDC, India Post, Blue Dart, local delivery: enter the details and the customer gets the tracking link.</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label>
                    <span className="label">Courier</span>
                    <input name="courier" list="couriers" required className="input" />
                    <datalist id="couriers">{["Delhivery", "DTDC", "Blue Dart", "India Post", "Xpressbees", "Ecom Express", "Shadowfax", "Local delivery"].map((c) => <option key={c} value={c} />)}</datalist>
                  </label>
                  <label>
                    <span className="label">AWB / tracking no.</span>
                    <input name="awb" required className="input font-mono" />
                  </label>
                  <label className="sm:col-span-2">
                    <span className="label">Tracking link (optional)</span>
                    <input name="trackingUrl" type="url" placeholder="https://" className="input" />
                  </label>
                </div>
              </ActionForm>
            </div>
          )}
          {shipments.filter((x) => x.status === "cancelled").length > 0 && (
            <p className="mt-3 text-xs text-[#A2918B]">Cancelled earlier: {shipments.filter((x) => x.status === "cancelled").map((x) => `${x.courier || x.provider} ${x.awb}`.trim()).join(", ")}</p>
          )}
        </section>
      )}
      {o.paymentStatus === "paid" && o.total > 0 && !o.refundRef && (
        <ActionForm action={refundOrder} submit="Refund" className="card" data-testid="refund-panel">
          <input type="hidden" name="number" value={o.number} />
          <p className="text-lg font-bold">Refund</p>
          <p className="mb-4 text-xs text-[#6E5C57]">
            {gatewayRefund ? "Sent back to the customer's card / UPI through Razorpay." : o.paymentMethod === "cod" ? "Cash-on-delivery order: pay the customer by UPI or bank, then record the reference here." : "Test-mode payment: record a reference to mark it refunded."}
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              <span className="label">Amount ₹ (max {o.total.toLocaleString("en-IN")})</span>
              <input name="amount" type="number" min={1} max={o.total} defaultValue={o.total} className="input" />
            </label>
            {!gatewayRefund && (
              <label>
                <span className="label">UPI / bank reference</span>
                <input name="ref" className="input" />
              </label>
            )}
          </div>
        </ActionForm>
      )}
      {o.refundRef && <p className="card text-sm">Refunded · reference <b className="font-mono">{o.refundRef}</b></p>}
      <ActionForm action={updateOrder} submit="Update order" className="card">
        <input type="hidden" name="number" value={o.number} />
        <p className="mb-4 text-lg font-bold">Fulfilment</p>
        <div className="grid gap-4 md:grid-cols-4">
          <label>
            <span className="label">Order status</span>
            <select name="status" defaultValue={o.status} className="input capitalize">
              {ORDER_STATUSES.filter((x) => !dead || x === "cancelled" || x === "returned").map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="label">Payment</span>
            <select name="paymentStatus" defaultValue={o.paymentStatus} className="input capitalize">
              {["pending", "paid", "failed", "refunded"].map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="label">Tracking number</span>
            <input name="tracking" defaultValue={o.tracking ?? ""} placeholder="e.g. DTDC Z12345678" className="input" />
          </label>
          <label>
            <span className="label">Timeline note (optional)</span>
            <input name="note" placeholder="Shown to the customer" className="input" />
          </label>
        </div>
        <p className="mt-3 text-xs text-[#A2918B]">Cancelling or marking returned puts the items back in stock.</p>
      </ActionForm>
      <OrderView o={o} />
    </div>
  );
}
