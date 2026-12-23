import { ArrowRight } from "lucide-react";
import { count, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { RevenueChart } from "@/components/admin/charts";
import { KpiRow, Panel } from "@/components/admin/kpi";
import { dtt } from "@/components/admin/table";
import { StatusBadge } from "@/components/store/order-view";
import { getAnalytics, lowStock } from "@/lib/analytics";
import { can, requireStaff } from "@/lib/auth";
import { inr } from "@/lib/data";
import { getDb, schema as s } from "@/lib/db";
import { PERMISSIONS } from "@/lib/permissions";

export default async function Page({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const u = await requireStaff();
  const { denied } = await searchParams;
  const db = await getDb();
  const [a, recent, low, [pending]] = await Promise.all([
    can(u, "analytics") ? getAnalytics(30) : null,
    can(u, "orders") ? db.query.orders.findMany({ orderBy: desc(s.orders.createdAt), limit: 6 }) : [],
    can(u, "products") ? lowStock(6) : [],
    db.select({ n: count() }).from(s.orders).where(eq(s.orders.status, "pending")),
  ]);
  const hour = Number(new Date().toLocaleString("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }));
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">
          {hello}, <span className="grad">{u.name.split(" ")[0]}</span>
        </h1>
        <p className="mt-1 text-sm text-[#6E5C57]">
          {can(u, "orders") && pending.n > 0 ? (
            <>
              <Link href="/admin/orders?status=pending" className="font-semibold text-[#5A1A2B]">
                {pending.n} order{pending.n > 1 ? "s" : ""} waiting for confirmation
              </Link>{" "}
              ·{" "}
            </>
          ) : null}
          Here&apos;s how the store did in the last 30 days.
        </p>
      </div>
      {denied && (
        <p className="rounded-xl bg-[#FEF3C7] px-4 py-3 text-sm text-[#92400E]">
          You don&apos;t have access to <b>{PERMISSIONS.find((p) => p.key === denied)?.label ?? denied}</b>. Ask an admin to grant it from Staff & roles.
        </p>
      )}
      {a && (
        <>
          <KpiRow cur={a.cur} prev={a.prev} />
          <Panel
            title="Revenue per day"
            action={
              <Link href="/admin/analytics" className="text-xs font-semibold text-[#5A1A2B]">
                Full analytics <ArrowRight size={14} className="inline-block -mt-0.5" aria-hidden />
              </Link>
            }
          >
            <RevenueChart data={a.series} />
          </Panel>
        </>
      )}
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        {can(u, "orders") && (
          <Panel
            title="Recent orders"
            action={
              <Link href="/admin/orders" className="text-xs font-semibold text-[#5A1A2B]">
                All orders <ArrowRight size={14} className="inline-block -mt-0.5" aria-hidden />
              </Link>
            }
          >
            <ul className="divide-y divide-black/5 text-sm">
              {recent.map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/orders/${o.number}`} className="flex items-center gap-3 py-2.5 hover:text-[#5A1A2B]">
                    <span className="w-28 font-semibold">{o.number}</span>
                    <span className="flex-1 truncate text-[#6E5C57]">
                      {o.address.name} · {dtt(o.createdAt)}
                    </span>
                    <StatusBadge status={o.status} />
                    <span className="w-24 text-right font-semibold tabular-nums">{inr(o.total)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        )}
        {can(u, "products") && (
          <Panel
            title="Low stock"
            action={
              <Link href="/admin/products?sort=stock" className="text-xs font-semibold text-[#5A1A2B]">
                Manage <ArrowRight size={14} className="inline-block -mt-0.5" aria-hidden />
              </Link>
            }
          >
            <ul className="space-y-2 text-sm">
              {low.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3">
                  <Link href={`/admin/products/${p.id}`} className="truncate hover:text-[#5A1A2B]">
                    {p.name}
                  </Link>
                  <span className={"shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold " + (p.stock === 0 ? "bg-[#FEE2E2] text-[#991B1B]" : "bg-[#FEF3C7] text-[#92400E]")}>
                    {p.stock === 0 ? "Sold out" : `${p.stock} left`}
                  </span>
                </li>
              ))}
              {!low.length && <li className="text-[#6E5C57]">Everything is well stocked.</li>}
            </ul>
          </Panel>
        )}
      </div>
      {!a && !recent.length && !low.length && (
        <p className="card text-sm text-[#6E5C57]">Use the menu on the left to get to the sections you manage.</p>
      )}
    </div>
  );
}
