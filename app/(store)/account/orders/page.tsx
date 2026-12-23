import { ArrowRight } from "lucide-react";
import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { StatusBadge } from "@/components/store/order-view";
import { requireUser } from "@/lib/auth";
import { inr } from "@/lib/data";
import { getDb, schema as s } from "@/lib/db";

export const metadata: Metadata = { title: "My orders — GeetVastra", robots: { index: false } };

export default async function Page() {
  const u = await requireUser("/account/orders");
  const db = await getDb();
  const orders = await db.query.orders.findMany({ where: eq(s.orders.userId, u.id), orderBy: desc(s.orders.createdAt), with: { items: true } });
  if (!orders.length)
    return (
      <div className="card text-center">
        <p className="text-lg font-semibold">No orders yet</p>
        <Link href="/shop" className="btn-pink mt-4">
          Start shopping <span className="knob"><ArrowRight size={15} strokeWidth={2.5} /></span>
        </Link>
      </div>
    );
  return (
    <ul className="space-y-3">
      {orders.map((o) => (
        <li key={o.id}>
          <Link href={`/account/orders/${o.number}`} className="card flex flex-wrap items-center gap-4 !p-5 transition-shadow hover:shadow-lg">
            <div className="flex -space-x-3">
              {o.items.slice(0, 3).map((i) => (
                <span key={i.id} className="h-12 w-10 rounded-lg ring-2 ring-white" style={{ background: i.color ?? "#ddd" }} />
              ))}
            </div>
            <div className="flex-1">
              <p className="font-semibold">{o.number}</p>
              <p className="text-xs text-[#6E5C57]">
                {o.createdAt.toLocaleDateString("en-IN", { dateStyle: "medium" })} · {o.items.reduce((a, i) => a + i.qty, 0)} item(s)
              </p>
            </div>
            <StatusBadge status={o.status} />
            <span className="w-24 text-right font-bold">{inr(o.total)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
