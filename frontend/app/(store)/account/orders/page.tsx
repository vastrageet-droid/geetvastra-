import type { Metadata } from "next";
import Link from "next/link";
import { StatusBadge } from "@/components/store/order-view";
import { inr } from "@/lib/data";
import { myOrders } from "@/lib/loaders";

export const metadata: Metadata = { title: "My orders — GeetVastra", robots: { index: false } };

export default async function Page() {
  const orders = await myOrders();
  if (!orders.length)
    return (
      <div className="card text-center">
        <p className="text-lg font-semibold">No orders yet</p>
        <Link href="/shop" className="btn-pink mt-4">
          Start shopping
        </Link>
      </div>
    );
  return (
    <ul className="space-y-3">
      {orders.map((o) => (
        <li key={o.id}>
          <Link href={`/account/orders/${o.number}`} className="card flex flex-wrap items-center gap-4 !p-5 transition-shadow">
            <div className="flex -space-x-3">
              {o.items.slice(0, 3).map((i) => (
                <span key={i.id} className="h-12 w-10 ring-2 ring-white" style={{ background: i.color ?? "#ddd" }} />
              ))}
            </div>
            <div className="flex-1">
              <p className="font-semibold">{o.number}</p>
              <p className="text-xs text-soft">
                {o.createdAt.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium" })} · {o.items.reduce((a, i) => a + i.qty, 0)} item(s)
              </p>
            </div>
            <StatusBadge status={o.status} />
            <span className="w-24 text-right font-semibold">{inr(o.total)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
