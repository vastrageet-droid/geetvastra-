import { TrendingDown, TrendingUp } from "lucide-react";
import type { Kpis } from "@/lib/analytics";
import { inr } from "@/lib/data";

function Delta({ now, before, invert = false }: { now: number; before: number; invert?: boolean }) {
  if (!before) return <span className="text-xs text-[#A2918B]">no prior data</span>;
  const pct = ((now - before) / before) * 100;
  const up = pct >= 0;
  const good = invert ? !up : up;
  return (
    <span className={"text-xs font-semibold " + (Math.abs(pct) < 0.5 ? "text-[#6E5C57]" : good ? "text-[#047857]" : "text-[#B91C1C]")}>
      {up ? <TrendingUp size={13} className="inline-block -mt-0.5" aria-hidden /> : <TrendingDown size={13} className="inline-block -mt-0.5" aria-hidden />} {Math.abs(pct).toFixed(1)}% <span className="font-normal text-[#A2918B]">vs previous</span>
    </span>
  );
}

export function KpiRow({ cur, prev }: { cur: Kpis; prev: Kpis }) {
  const tiles = [
    { label: "Revenue", v: inr(cur.revenue), now: cur.revenue, was: prev.revenue },
    { label: "Orders", v: cur.orders.toLocaleString("en-IN"), now: cur.orders, was: prev.orders },
    { label: "Avg order value", v: inr(cur.aov), now: cur.aov, was: prev.aov },
    { label: "Customers who ordered", v: cur.customers.toLocaleString("en-IN"), now: cur.customers, was: prev.customers },
    { label: "Conversion rate", v: (cur.conversion * 100).toFixed(2) + "%", now: cur.conversion, was: prev.conversion },
  ];
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
      {tiles.map((t) => (
        <div key={t.label} className="card !p-5">
          <p className="text-xs text-[#6E5C57]">{t.label}</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#2B1018]">{t.v}</p>
          <div className="mt-1">
            <Delta now={t.now} before={t.was} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function Panel({ title, children, action, className = "" }: { title: string; children: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <section className={"card " + className}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-bold text-[#2B1018]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
