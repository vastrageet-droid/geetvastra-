"use client";

import { X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { MEASURES, SIZE_CHART, SLEEVES } from "@/lib/sizes";

/** Body-measurement chart with an inches / cm toggle. */
export function SizeChart() {
  const [cm, setCm] = useState(false);
  const f = (n: number) => (cm ? Math.round(n * 2.54) : n);
  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-xs text-[#6E5C57]">Body measurements. We add the ease when we stitch.</p>
        <div className="flex rounded-full bg-black/5 p-0.5 text-xs font-semibold">
          {(["in", "cm"] as const).map((u) => (
            <button key={u} type="button" onClick={() => setCm(u === "cm")} className={"rounded-full px-3 py-1 " + ((u === "cm") === cm ? "bg-white shadow-sm" : "text-[#6E5C57]")}>
              {u}
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto rounded-2xl ring-1 ring-black/10">
        <table className="w-full text-center text-sm" data-testid="size-chart">
          <thead className="bg-[#FAF6EF] text-xs uppercase tracking-wider text-[#6E5C57]">
            <tr>
              {["Size", "Bust", "Waist", "Hip", "Shoulder", "US", "UK"].map((h) => (
                <th key={h} className="px-3 py-2 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {SIZE_CHART.map((r) => (
              <tr key={r.size} className="border-t border-black/5">
                <td className="px-3 py-2 font-bold">{r.size}</td>
                <td className="px-3 py-2">{f(r.bust)}</td>
                <td className="px-3 py-2">{f(r.waist)}</td>
                <td className="px-3 py-2">{f(r.hip)}</td>
                <td className="px-3 py-2">{f(r.shoulder)}</td>
                <td className="px-3 py-2 text-[#6E5C57]">{r.us}</td>
                <td className="px-3 py-2 text-[#6E5C57]">{r.uk}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** "Size chart" link that opens the chart in a sheet. */
export function SizeChartButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="text-xs font-semibold text-[#5A1A2B] underline-offset-2 hover:underline" data-testid="size-chart-open">
        Size chart
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[120] grid place-items-center bg-black/50 p-4" onClick={() => setOpen(false)}>
            <motion.div
              initial={{ y: 30, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 20, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-6"
              role="dialog"
              aria-label="Size chart"
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-xl font-bold">Size chart</h3>
                <button onClick={() => setOpen(false)} className="grid h-9 w-9 place-items-center rounded-full bg-black/5" aria-label="Close">
                  <X size={16} aria-hidden />
                </button>
              </div>
              <SizeChart />
              <div className="mt-5 space-y-2 text-sm text-[#58423F]">
                <p>
                  <b>Between two sizes?</b> Pick the larger one, or choose <b>Custom</b> and enter your own measurements. Custom fitting is free.
                </p>
                <p>
                  <b>How to measure:</b> bust and hip around the fullest part, waist at the natural waist, shoulder tip to tip across the back. Keep the tape snug.
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export type Measurements = Record<string, string>;

/** Custom-measurement form shown when the shopper picks "Custom". Bust, waist and hip are required. */
export function MeasureForm({ value, onChange }: { value: Measurements; onChange: (m: Measurements) => void }) {
  return (
    <div className="rounded-2xl bg-white p-4 ring-1 ring-black/5" data-testid="measure-form">
      <p className="text-sm font-semibold">Your measurements (inches)</p>
      <p className="text-xs text-[#6E5C57]">Bust, waist and hip are needed. Leave the rest blank to use our standard lengths.</p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {MEASURES.map((f) => (
          <label key={f.key} className="text-xs">
            <span className="font-medium">
              {f.label}
              {["bust", "waist", "hip"].includes(f.key) && <span className="text-[#5A1A2B]"> *</span>}
            </span>
            <input
              inputMode="decimal"
              value={value[f.key] ?? ""}
              onChange={(e) => onChange({ ...value, [f.key]: e.target.value.replace(/[^\d.]/g, "").slice(0, 4) })}
              placeholder={`${f.min}–${f.max}`}
              title={f.hint}
              name={"m-" + f.key}
              className="mt-1 w-full rounded-xl bg-[#FAF6EF] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#5A1A2B]/40"
            />
          </label>
        ))}
        <label className="text-xs">
          <span className="font-medium">Sleeves</span>
          <select value={value.sleeves ?? "As shown"} onChange={(e) => onChange({ ...value, sleeves: e.target.value })} className="mt-1 w-full rounded-xl bg-[#FAF6EF] px-2 py-2 text-sm outline-none">
            {SLEEVES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}

/** Returns an error message, or null when the custom measurements are usable. */
export function checkMeasures(m: Measurements): string | null {
  for (const f of MEASURES) {
    const v = m[f.key];
    const req = ["bust", "waist", "hip"].includes(f.key);
    if (!v) {
      if (req) return `Enter your ${f.label.toLowerCase()}`;
      continue;
    }
    const n = Number(v);
    if (!Number.isFinite(n) || n < f.min || n > f.max) return `${f.label} should be between ${f.min} and ${f.max} inches`;
  }
  return null;
}
