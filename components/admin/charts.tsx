"use client";

import { useMemo, useRef, useState } from "react";

/* Chart roles — one place to swap values (light surface; the admin has no dark theme). */
const C = {
  series: "#257de0",
  surface: "#ffffff",
  grid: "#ECEBE8",
  text: "#2B1018",
  muted: "#6E5C57",
};
const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const short = (n: number) => (n >= 1e7 ? `₹${(n / 1e7).toFixed(1)}Cr` : n >= 1e5 ? `₹${(n / 1e5).toFixed(1)}L` : n >= 1e3 ? `₹${Math.round(n / 1e3)}k` : `₹${n}`);
const dayLabel = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });

function niceMax(v: number) {
  if (v <= 0) return 1000;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= v)!;
}

/** Daily revenue: 2px line + light area, crosshair + tooltip on hover/focus, table fallback. */
export function RevenueChart({ data }: { data: { day: string; revenue: number; orders: number }[] }) {
  const W = 720,
    H = 240,
    L = 52,
    R = 12,
    T = 12,
    B = 28;
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const max = niceMax(Math.max(...data.map((d) => d.revenue)));
  const x = (i: number) => L + (data.length === 1 ? 0 : (i / (data.length - 1)) * (W - L - R));
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const line = useMemo(() => data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d.revenue).toFixed(1)}`).join(""), [data, max]); // eslint-disable-line react-hooks/exhaustive-deps
  const area = `${line}L${x(data.length - 1)},${y(0)}L${x(0)},${y(0)}Z`;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const every = Math.ceil(data.length / 7);

  function move(e: React.PointerEvent) {
    const r = svg.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const i = Math.round(((px - L) / (W - L - R)) * (data.length - 1));
    setHover(Math.max(0, Math.min(data.length - 1, i)));
  }
  const h = hover != null ? data[hover] : null;

  return (
    <div>
      <div className="mb-2 flex justify-end">
        <button onClick={() => setTable((t) => !t)} className="text-xs font-semibold text-[#6E5C57] hover:text-[#2B1018]">
          {table ? "Show chart" : "Show table"}
        </button>
      </div>
      {table ? (
        <div className="max-h-64 overflow-y-auto text-sm">
          <table className="w-full">
            <thead className="text-left text-xs text-[#6E5C57]">
              <tr>
                <th className="py-1 font-medium">Day</th>
                <th className="py-1 text-right font-medium">Orders</th>
                <th className="py-1 text-right font-medium">Revenue</th>
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.day} className="border-t border-black/5">
                  <td className="py-1">{dayLabel(d.day)}</td>
                  <td className="py-1 text-right tabular-nums">{d.orders}</td>
                  <td className="py-1 text-right tabular-nums">{inr(d.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative">
          <svg
            ref={svg}
            viewBox={`0 0 ${W} ${H}`}
            className="w-full touch-none select-none"
            role="img"
            aria-label={`Daily revenue over ${data.length} days`}
            tabIndex={0}
            onPointerMove={move}
            onPointerLeave={() => setHover(null)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") setHover((v) => Math.min(data.length - 1, (v ?? -1) + 1));
              if (e.key === "ArrowLeft") setHover((v) => Math.max(0, (v ?? data.length) - 1));
            }}
            onBlur={() => setHover(null)}
          >
            {ticks.map((t) => (
              <g key={t}>
                <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke={C.grid} strokeWidth={1} />
                <text x={L - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill={C.muted}>
                  {short(t)}
                </text>
              </g>
            ))}
            {data.map((d, i) =>
              i % every === 0 ? (
                <text key={d.day} x={x(i)} y={H - 8} textAnchor="middle" fontSize={11} fill={C.muted}>
                  {dayLabel(d.day)}
                </text>
              ) : null,
            )}
            <path d={area} fill={C.series} opacity={0.1} />
            <path d={line} fill="none" stroke={C.series} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {h && (
              <>
                <line x1={x(hover!)} x2={x(hover!)} y1={T} y2={H - B} stroke={C.muted} strokeWidth={1} strokeDasharray="3 3" />
                <circle cx={x(hover!)} cy={y(h.revenue)} r={5} fill={C.series} stroke={C.surface} strokeWidth={2} />
              </>
            )}
          </svg>
          {h && (
            <div
              className="pointer-events-none absolute top-0 z-10 rounded-xl bg-white px-3 py-2 text-xs shadow-lg ring-1 ring-black/5"
              style={{ left: `${(x(hover!) / W) * 100}%`, transform: `translateX(${hover! > data.length / 2 ? "calc(-100% - 10px)" : "10px"})` }}
            >
              <p className="font-semibold text-[#2B1018]">{dayLabel(h.day)}</p>
              <p className="mt-1 flex items-center gap-1.5 text-[#2B1018]">
                <span className="inline-block h-2 w-2 rounded-full" style={{ background: C.series }} />
                Revenue <b className="ml-auto pl-3 tabular-nums">{inr(h.revenue)}</b>
              </p>
              <p className="text-[#6E5C57]">
                Orders <b className="float-right pl-3 tabular-nums text-[#2B1018]">{h.orders}</b>
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Horizontal bar list (one hue — magnitude only). Labels/values stay in text inks. */
export function BarList({ rows, format = "number" }: { rows: { label: string; value: number; sub?: string }[]; format?: "number" | "inr" }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...rows.map((r) => r.value));
  const fmt = (v: number) => (format === "inr" ? inr(v) : v.toLocaleString("en-IN"));
  if (!rows.length) return <p className="py-6 text-center text-sm text-[#A2918B]">No data in this period.</p>;
  return (
    <ul className="space-y-2.5">
      {rows.map((r, i) => (
        <li key={r.label} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)} className="text-sm">
          <div className="flex items-baseline justify-between gap-3">
            <span className="truncate text-[#2B1018]">{r.label}</span>
            <span className="shrink-0 tabular-nums text-[#2B1018]">
              {fmt(r.value)}
              {r.sub && <span className="ml-1.5 text-xs text-[#6E5C57]">{r.sub}</span>}
            </span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-[#F3F2EF]">
            <div className="h-2 rounded-full transition-opacity" style={{ width: `${Math.max(1.5, (r.value / max) * 100)}%`, background: C.series, opacity: hover == null || hover === i ? 1 : 0.45 }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Conversion funnel: each step as a share of the first, with step-to-step drop-off. */
export function Funnel({ steps }: { steps: { label: string; n: number }[] }) {
  const top = Math.max(1, steps[0]?.n ?? 1);
  return (
    <ol className="space-y-3">
      {steps.map((s, i) => {
        const prev = i ? steps[i - 1].n : s.n;
        const step = prev ? (s.n / prev) * 100 : 0;
        return (
          <li key={s.label} className="text-sm">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[#2B1018]">{s.label}</span>
              <span className="tabular-nums text-[#2B1018]">
                {s.n.toLocaleString("en-IN")} <span className="text-xs text-[#6E5C57]">{((s.n / top) * 100).toFixed(1)}%</span>
              </span>
            </div>
            <div className="mt-1 h-2.5 rounded-full bg-[#F3F2EF]">
              <div className="h-2.5 rounded-full" style={{ width: `${Math.max(1.5, (s.n / top) * 100)}%`, background: C.series }} />
            </div>
            {i > 0 && <p className="mt-0.5 text-right text-[11px] text-[#A2918B]">{step.toFixed(0)}% of previous step</p>}
          </li>
        );
      })}
    </ol>
  );
}
