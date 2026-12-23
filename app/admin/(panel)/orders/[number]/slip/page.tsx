import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/store/print";
import { requireStaff } from "@/lib/auth";
import { inr } from "@/lib/data";
import { getDb, schema as s } from "@/lib/db";
import { getSettings } from "@/lib/store";

export const metadata: Metadata = { title: "Packing slip", robots: { index: false } };

/** Printable packing slip + address label. Gift orders hide prices. */
export default async function Slip({ params }: { params: Promise<{ number: string }> }) {
  await requireStaff("orders");
  const { number } = await params;
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: eq(s.orders.number, number), with: { items: { with: { product: { columns: { sku: true, slug: true } } } } } });
  if (!o) notFound();
  const sh = await db.query.shipments.findFirst({ where: eq(s.shipments.orderId, o.id), orderBy: desc(s.shipments.id) });
  const { store, support } = await getSettings();
  const cod = o.paymentMethod === "cod" && o.paymentStatus !== "paid";
  return (
    <main className="fixed inset-0 z-[100] overflow-auto bg-[#F2EBE0] print:static print:bg-white">
      <div className="mx-auto my-8 max-w-2xl space-y-6 print:my-0">
        {/* address label: cut along the dashed line */}
        <section className="border-2 border-dashed border-[#2B1018] bg-white p-6 text-sm" data-testid="ship-label">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#6E5C57]">Deliver to</p>
              <p className="mt-1 text-xl font-bold">{o.address.name}</p>
              <p className="text-base leading-snug">
                {o.address.line1}
                {o.address.line2 ? `, ${o.address.line2}` : ""}
                <br />
                {o.address.city}, {o.address.state}
                <br />
                <b className="text-2xl tracking-widest">{o.address.pincode}</b>
                <br />
                Ph: {o.address.phone}
              </p>
            </div>
            <div className="text-right">
              <p className={"rounded-lg px-3 py-2 text-lg font-extrabold " + (cod ? "bg-[#2B1018] text-white" : "ring-2 ring-[#2B1018]")}>{cod ? `COD ${inr(o.total)}` : "PREPAID"}</p>
              {o.shippingMethod === "express" && <p className="mt-2 rounded-lg bg-[#5A1A2B] px-3 py-1 text-sm font-bold text-white">EXPRESS</p>}
              <p className="mt-3 font-mono text-sm">{o.number}</p>
              {sh?.awb && (
                <p className="mt-1 text-xs">
                  {sh.courier} · <b className="font-mono">{sh.awb}</b>
                </p>
              )}
            </div>
          </div>
          <p className="mt-4 border-t border-black/10 pt-3 text-xs text-[#58423F]">
            From: {store.name || "GeetVastra"}
            {support.storeAddress ? `, ${support.storeAddress}` : ""}
            {store.phone ? ` · ${store.phone}` : ""}
          </p>
        </section>

        <section className="bg-white p-8 text-sm">
          <div className="flex items-start justify-between">
            <p className="font-serif text-3xl italic text-[#5A1A2B]">{store.name || "GeetVastra"}</p>
            <div className="text-right text-xs text-[#6E5C57]">
              <p className="text-lg font-extrabold text-[#2B1018]">PACKING SLIP</p>
              {o.number} · {o.createdAt.toLocaleDateString("en-IN", { dateStyle: "medium" })}
            </div>
          </div>
          <table className="mt-6 w-full">
            <thead>
              <tr className="border-b-2 border-[#2B1018] text-left text-[11px] uppercase tracking-wider text-[#6E5C57]">
                <th className="w-8 py-2">✓</th>
                <th className="py-2">Item</th>
                <th className="py-2">SKU</th>
                <th className="py-2 text-right">Qty</th>
                {!o.giftWrap && <th className="py-2 text-right">Amount</th>}
              </tr>
            </thead>
            <tbody>
              {o.items.map((i) => (
                <tr key={i.id} className="border-b border-black/5 align-top">
                  <td className="py-2.5">
                    <span className="inline-block h-4 w-4 rounded border border-[#2B1018]" />
                  </td>
                  <td className="py-2.5">
                    <b>{i.name}</b>
                    {i.variant && <span className="block text-xs">{i.variant}</span>}
                  </td>
                  <td className="py-2.5 font-mono text-xs">{i.product?.sku || i.product?.slug || "—"}</td>
                  <td className="py-2.5 text-right text-base font-bold">{i.qty}</td>
                  {!o.giftWrap && <td className="py-2.5 text-right">{inr(i.price * i.qty)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
          {o.giftWrap && (
            <div className="mt-6 rounded-xl bg-[#F5ECE8] p-4">
              <p className="font-bold text-[#5A1A2B]">Gift order: wrap in the fabric pouch, no prices inside.</p>
              {o.giftMessage && <p className="mt-2 font-serif text-base italic">&ldquo;{o.giftMessage}&rdquo;</p>}
            </div>
          )}
          <p className="mt-8 text-center text-xs text-[#A2918B]">Thank you for shopping with {store.name || "GeetVastra"}. For exchanges or help, WhatsApp {support.whatsapp || store.phone}.</p>
        </section>
        <div className="text-center print:hidden">
          <PrintButton />
        </div>
      </div>
    </main>
  );
}
