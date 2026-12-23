"use client";

import { useActionState, useState } from "react";
import { saveInventory } from "@/app/actions/inventory";

type Row = { id: number; stock: number; lowStock: number; sizes: string[]; sizeStock: Record<string, number> };

/** Inline stock editor for one product: total count, or one box per size. */
export function StockEditor({ p }: { p: Row }) {
  const [s, run, pending] = useActionState(saveInventory, undefined);
  const [perSize, setPerSize] = useState(Object.keys(p.sizeStock).length > 0);
  const sizes = p.sizes.length ? p.sizes : Object.keys(p.sizeStock);
  return (
    <form action={run} className="flex flex-wrap items-end gap-2" data-testid={`stock-${p.id}`}>
      <input type="hidden" name="productId" value={p.id} />
      <input type="hidden" name="mode" value={perSize ? "sizes" : "total"} />
      {perSize ? (
        sizes.map((z) => (
          <label key={z} className="w-14">
            <span className="block text-center text-[10px] font-bold text-[#A2918B]">{z}</span>
            <input name={`size-${z}`} type="number" min={0} defaultValue={p.sizeStock[z] ?? 0} className={"input !px-1 !py-1 text-center text-sm " + ((p.sizeStock[z] ?? 0) === 0 ? "!bg-[#FEF2F2]" : "")} />
          </label>
        ))
      ) : (
        <label className="w-20">
          <span className="block text-[10px] font-bold text-[#A2918B]">TOTAL</span>
          <input name="total" type="number" min={0} defaultValue={p.stock} className="input !py-1 text-sm" />
        </label>
      )}
      <label className="w-16">
        <span className="block text-[10px] font-bold text-[#A2918B]">ALERT ≤</span>
        <input name="lowStock" type="number" min={0} defaultValue={p.lowStock} className="input !py-1 text-sm" />
      </label>
      <label>
        <span className="block text-[10px] font-bold text-[#A2918B]">WHY</span>
        <select name="reason" className="input !py-1 text-sm">
          <option value="restock">New stock</option>
          <option value="count">Stock count</option>
          <option value="manual">Correction</option>
        </select>
      </label>
      <button disabled={pending} className="rounded-full bg-[#2B1018] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
        {pending ? "…" : "Save"}
      </button>
      {sizes.length > 0 && (
        <button type="button" onClick={() => setPerSize((v) => !v)} className="text-[11px] font-semibold text-[#6E5C57] underline">
          {perSize ? "Use one total" : "Track per size"}
        </button>
      )}
      {s?.error && <span className="w-full text-xs text-[#B91C1C]">{s.error}</span>}
      {s?.ok && <span className="text-xs text-[#15803D]">{s.ok}</span>}
    </form>
  );
}
