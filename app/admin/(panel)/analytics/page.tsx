import Link from "next/link";
import { BarList, Funnel, RevenueChart } from "@/components/admin/charts";
import { KpiRow, Panel } from "@/components/admin/kpi";
import { PageTitle } from "@/components/admin/table";
import { getAnalytics } from "@/lib/analytics";
import { requireStaff } from "@/lib/auth";
import { inr } from "@/lib/data";

const RANGES = [7, 30, 90];

export default async function Page({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  await requireStaff("analytics");
  const r = Number((await searchParams).range);
  const days = RANGES.includes(r) ? r : 30;
  const a = await getAnalytics(days);
  const statusTotal = a.statuses.reduce((x, s) => x + s.n, 0);
  const payTotal = a.payments.reduce((x, p) => x + p.n, 0);
  return (
    <div className="space-y-6">
      <PageTitle
        actions={
          <div className="flex rounded-full bg-white p-1 text-xs font-semibold">
            {RANGES.map((d) => (
              <Link key={d} href={`?range=${d}`} className={"rounded-full px-3.5 py-1.5 " + (d === days ? "bg-[#2B1018] text-white" : "text-[#58423F]")}>
                {d} days
              </Link>
            ))}
          </div>
        }
      >
        Analytics
      </PageTitle>
      <KpiRow cur={a.cur} prev={a.prev} />
      <Panel title={`Revenue per day · last ${days} days`}>
        <RevenueChart data={a.series} />
      </Panel>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Conversion funnel (unique sessions)">
          <Funnel steps={a.funnel} />
        </Panel>
        <Panel title="Top products by revenue">
          <BarList format="inr" rows={a.topProducts.map((p) => ({ label: p.name, value: p.revenue, sub: `${p.qty} sold` }))} />
        </Panel>
        <Panel title="Revenue by category">
          <BarList format="inr" rows={a.byCategory.map((c) => ({ label: c.name, value: c.revenue }))} />
        </Panel>
        <Panel title="Most viewed products">
          <BarList rows={a.viewed.map((v) => ({ label: v.name, value: v.n, sub: "views" }))} />
        </Panel>
        <Panel title="Orders by status">
          <BarList rows={a.statuses.sort((x, y) => y.n - x.n).map((s) => ({ label: s.status[0].toUpperCase() + s.status.slice(1), value: s.n, sub: statusTotal ? `${Math.round((s.n / statusTotal) * 100)}%` : "" }))} />
        </Panel>
        <Panel title="Top searches">
          <BarList rows={a.searches.map((s) => ({ label: `“${s.q}”`, value: s.n }))} />
        </Panel>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {a.payments.map((p) => (
          <div key={p.method} className="card !p-5">
            <p className="text-xs text-[#6E5C57]">{p.method === "cod" ? "Cash on delivery" : "Online payments"}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{payTotal ? Math.round((p.n / payTotal) * 100) : 0}%</p>
            <p className="text-xs text-[#A2918B]">{p.n} orders</p>
          </div>
        ))}
        <div className="card !p-5">
          <p className="text-xs text-[#6E5C57]">New customer sign-ups</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{a.cur.newCustomers}</p>
          <p className="text-xs text-[#A2918B]">{a.cur.sessions.toLocaleString("en-IN")} visitor sessions · AOV {inr(a.cur.aov)}</p>
        </div>
      </div>
    </div>
  );
}
