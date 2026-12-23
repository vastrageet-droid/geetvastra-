import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/store/print";
import { can, getUser, ordersFromCookie } from "@/lib/auth";
import { inr } from "@/lib/data";
import { getDb, schema as s } from "@/lib/db";
import { getSettings } from "@/lib/store";

export const metadata: Metadata = { title: "Invoice — GeetVastra", robots: { index: false } };

export default async function Invoice({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: eq(s.orders.number, number), with: { items: { with: { product: { columns: { hsn: true } } } } } });
  if (!o) notFound();
  const u = await getUser();
  const mine = ordersFromCookie((await cookies()).get("gv_orders")?.value);
  if (!((u && (u.id === o.userId || can(u, "orders"))) || mine.includes(number))) notFound();
  const { store, tax } = await getSettings();
  const taxable = o.total - o.shipping - o.tax;
  // Prices are tax-inclusive by default: show the GST that is already inside them.
  const includedGst = tax.inclusive && tax.percent ? Math.round(taxable - taxable / (1 + tax.percent / 100)) : 0;
  const date = o.createdAt.toLocaleDateString("en-IN", { dateStyle: "long" });

  return (
    <main className="mx-auto my-10 max-w-3xl bg-white p-10 text-sm text-[#2B1018] shadow-xl print:my-0 print:shadow-none">
      <div className="flex items-start justify-between">
        <div>
          <p className="font-serif text-4xl italic text-[#5A1A2B]">{store.name || "GeetVastra"}</p>
          <p className="mt-1 text-xs text-[#6E5C57]">
            {store.address && (
              <>
                {store.address}
                <br />
              </>
            )}
            {store.email}
            {store.phone ? ` · ${store.phone}` : ""}
          </p>
          {store.gstin && <p className="mt-1 text-xs font-semibold">GSTIN: <span className="font-mono">{store.gstin}</span></p>}
        </div>
        <div className="text-right">
          <p className="text-2xl font-extrabold tracking-tight">TAX INVOICE</p>
          <p className="mt-1 text-xs text-[#6E5C57]">
            Invoice #{o.number}
            <br />
            {date}
          </p>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-6 rounded-2xl bg-[#FAF6EF] p-5">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#A2918B]">Billed &amp; shipped to</p>
          <p className="mt-1 font-semibold">{o.address.name}</p>
          <p className="text-[#58423F]">
            {o.address.line1}
            {o.address.line2 ? `, ${o.address.line2}` : ""}
            <br />
            {o.address.city}, {o.address.state} {o.address.pincode}
            <br />
            {o.address.phone}
            {o.email ? <> · {o.email}</> : null}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#A2918B]">Payment</p>
          <p className="mt-1 font-semibold">{o.paymentMethod === "cod" ? "Cash on delivery" : "Online"}</p>
          <p className="capitalize text-[#58423F]">{o.paymentStatus}</p>
        </div>
      </div>

      <table className="mt-8 w-full">
        <thead>
          <tr className="border-b-2 border-[#2B1018] text-left text-[11px] uppercase tracking-wider text-[#6E5C57]">
            <th className="py-2">Item</th>
            <th className="py-2">HSN</th>
            <th className="py-2 text-right">Qty</th>
            <th className="py-2 text-right">Rate</th>
            <th className="py-2 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {o.items.map((i) => (
            <tr key={i.id} className="border-b border-black/5">
              <td className="py-2.5">
                {i.name}
                {i.variant && <span className="block text-xs text-[#A2918B]">{i.variant}</span>}
              </td>
              <td className="py-2.5 font-mono text-xs">{i.product?.hsn || "6204"}</td>
              <td className="py-2.5 text-right">{i.qty}</td>
              <td className="py-2.5 text-right">{inr(i.price)}</td>
              <td className="py-2.5 text-right">{inr(i.price * i.qty)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="ml-auto mt-6 w-72 space-y-1.5">
        <Line k="Subtotal" v={inr(o.subtotal)} />
        {o.discount > 0 && <Line k={`Discount${o.couponCode ? ` (${o.couponCode})` : ""}`} v={"−" + inr(o.discount)} />}
        {o.tierDiscount > 0 && <Line k="Order offer" v={"−" + inr(o.tierDiscount)} />}
        <Line k={o.shippingMethod === "express" ? "Shipping (express)" : "Shipping"} v={o.shipping ? inr(o.shipping) : "Free"} />
        {o.tax > 0 && <Line k={`GST (${tax.percent}%)`} v={inr(o.tax)} />}
        {o.pointsUsed > 0 && <Line k="Paid with points" v={"−" + inr(o.pointsUsed)} />}
        {o.giftCardCode && o.giftCardAmount > 0 && <Line k={`Gift card (${o.giftCardCode})`} v={"−" + inr(o.giftCardAmount)} />}
        <div className="flex justify-between border-t-2 border-[#2B1018] pt-2 text-base font-bold">
          <span>Total</span>
          <span>{inr(o.total)}</span>
        </div>
        {includedGst > 0 && <p className="text-right text-[11px] text-[#6E5C57]">Includes GST of {inr(includedGst)} ({tax.percent}%)</p>}
      </div>

      <p className="mt-12 border-t border-black/10 pt-4 text-center text-[11px] text-[#A2918B]">Thank you for choosing GeetVastra. This is a computer-generated invoice and needs no signature.</p>
      <div className="mt-6 text-center">
        <PrintButton />
      </div>
    </main>
  );
}

const Line = ({ k, v }: { k: string; v: string }) => (
  <div className="flex justify-between text-[#58423F]">
    <span>{k}</span>
    <span>{v}</span>
  </div>
);
