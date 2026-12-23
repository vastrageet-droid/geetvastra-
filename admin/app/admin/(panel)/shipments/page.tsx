import Link from "next/link";
import { PageTitle } from "@/components/admin/table";
import { StatusBadge } from "@/components/store/order-view";
import { inr } from "@/lib/data";
import * as L from "@/lib/loaders";

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab = "ready" } = await searchParams;
  const { ready, moving, delhivery } = await L.shipments(tab);
  const tabs = [
    { k: "ready", t: `To ship (${ready.length})` },
    { k: "transit", t: "In transit" },
    { k: "delivered", t: "Delivered" },
  ];
  return (
    <div className="space-y-5">
      <PageTitle>Shipments</PageTitle>
      <p className="text-sm text-[#6E5C57]">
        {delhivery ? "Delhivery is connected: book each order from its page." : "Delhivery isn't connected; book in the Delhivery panel and enter the AWB on each order. Add DELHIVERY_TOKEN to .env.local to book from here."}
      </p>
      <nav className="flex gap-2">
        {tabs.map((t) => (
          <Link key={t.k} href={`/admin/shipments?tab=${t.k}`} className={"rounded-full px-4 py-1.5 text-sm font-semibold " + (tab === t.k ? "bg-[#2B1018] text-white" : "ring-1 ring-black/10")}>
            {t.t}
          </Link>
        ))}
      </nav>
      <div className="card overflow-x-auto p-0" data-testid="shipments-table">
        <table className="w-full text-sm">
          {tab === "ready" ? (
            <>
              <thead className="text-left text-xs uppercase tracking-wider text-[#6E5C57]">
                <tr>
                  {["Order", "Customer", "Pincode", "Payment", "Total", "Speed", ""].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {ready.map((o) => (
                  <tr key={o.id} className="border-t border-black/5">
                    <td className="px-4 py-3 font-mono font-semibold">{o.number}</td>
                    <td className="px-4 py-3">{o.address.name}<span className="block text-xs text-[#6E5C57]">{o.address.city}</span></td>
                    <td className="px-4 py-3 font-mono">{o.address.pincode}</td>
                    <td className="px-4 py-3">{o.paymentMethod === "cod" && o.paymentStatus !== "paid" ? <b>COD</b> : "Prepaid"}</td>
                    <td className="px-4 py-3">{inr(o.total)}</td>
                    <td className="px-4 py-3">{o.shippingMethod === "express" ? <span className="rounded-full bg-[#5A1A2B] px-2 py-0.5 text-[11px] font-bold text-white">EXPRESS</span> : "Standard"}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <Link href={`/admin/orders/${o.number}/slip`} target="_blank" className="mr-3 text-[#6E5C57]">Slip</Link>
                      <Link href={`/admin/orders/${o.number}`} className="font-semibold text-[#5A1A2B]">Ship</Link>
                    </td>
                  </tr>
                ))}
                {!ready.length && <tr><td colSpan={7} className="px-4 py-10 text-center text-[#A2918B]">Nothing waiting to ship.</td></tr>}
              </tbody>
            </>
          ) : (
            <>
              <thead className="text-left text-xs uppercase tracking-wider text-[#6E5C57]">
                <tr>
                  {["Order", "Customer", "Courier", "AWB", "Courier status", "Order", ""].map((h, i) => <th key={i} className="px-4 py-3">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {moving.map((m) => (
                  <tr key={m.sh.id} className="border-t border-black/5">
                    <td className="px-4 py-3 font-mono font-semibold">{m.number}</td>
                    <td className="px-4 py-3">{m.name}<span className="block text-xs text-[#6E5C57]">{m.city}</span></td>
                    <td className="px-4 py-3">{m.sh.courier}<span className="block text-xs capitalize text-[#A2918B]">{m.sh.provider}</span></td>
                    <td className="px-4 py-3 font-mono">{m.sh.trackingUrl ? <a href={m.sh.trackingUrl} target="_blank" rel="noopener noreferrer" className="text-[#5A1A2B]">{m.sh.awb}</a> : m.sh.awb}</td>
                    <td className="px-4 py-3 capitalize">{m.sh.status.replace(/_/g, " ")}<span className="block text-xs normal-case text-[#A2918B]">{m.sh.lastEvent}</span></td>
                    <td className="px-4 py-3"><StatusBadge status={m.status} /></td>
                    <td className="px-4 py-3 text-right"><Link href={`/admin/orders/${m.number}`} className="font-semibold text-[#5A1A2B]">Open</Link></td>
                  </tr>
                ))}
                {!moving.length && <tr><td colSpan={7} className="px-4 py-10 text-center text-[#A2918B]">No shipments here.</td></tr>}
              </tbody>
            </>
          )}
        </table>
      </div>
    </div>
  );
}
