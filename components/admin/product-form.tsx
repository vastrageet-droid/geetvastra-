import { saveProduct } from "@/app/actions/admin";
import type { Category, Product } from "@/lib/store";
import { SIZES } from "@/lib/sizes";
import { ActionForm, ImageUploader } from "./ui";

const KINDS = [
  ["suit", "Salwar suit"],
  ["sharara", "Sharara / gharara set"],
  ["anarkali", "Anarkali"],
  ["palazzo", "Palazzo set"],
  ["coord", "Co-ord set"],
  ["kurta", "Kurta"],
  ["dupatta", "Dupatta"],
  ["jewellery", "Jewellery / accessory"],
];
const PATTERNS: [string, string][] = [
  ["plain", "Minimal / plain"],
  ["checks", "Gota lattice"],
  ["buti", "Buttis"],
  ["stripes", "Thread work"],
  ["temple", "Heavy border"],
  ["zari", "Zari & dabka"],
];

export function ProductForm({ p, categories }: { p?: Product; categories: Category[] }) {
  return (
    <ActionForm action={saveProduct} submit={p ? "Save product" : "Create product"} className="grid gap-6 xl:grid-cols-[1fr_360px]">
      <input type="hidden" name="id" value={p?.id ?? ""} />
      <div className="space-y-6">
        <section className="card space-y-4">
          <label className="block">
            <span className="label">Name *</span>
            <input name="name" defaultValue={p?.name} required className="input" />
          </label>
          <label className="block">
            <span className="label">Short line (shown under the name)</span>
            <input name="line" defaultValue={p?.line} placeholder="Chanderi silk · gota patti" className="input" />
          </label>
          <label className="block">
            <span className="label">Description</span>
            <textarea name="description" defaultValue={p?.description} rows={5} className="input" />
          </label>
          <label className="block">
            <span className="label">URL slug</span>
            <div className="flex items-center gap-2 text-sm text-[#6E5C57]">
              /product/
              <input name="slug" defaultValue={p?.slug} placeholder="auto from name" className="input" />
            </div>
          </label>
        </section>
        <section className="card">
          <p className="mb-3 font-semibold">Photos</p>
          <ImageUploader initial={p?.images ?? []} />
        </section>
        <section className="card grid gap-4 sm:grid-cols-3">
          <label>
            <span className="label">Price (₹) *</span>
            <input name="price" type="number" min={1} defaultValue={p?.price} required className="input" />
          </label>
          <label>
            <span className="label">MRP (₹)</span>
            <input name="mrp" type="number" min={1} defaultValue={p?.mrp ?? ""} className="input" />
          </label>
          {p ? (
            <div>
              <span className="label">Ready stock</span>
              <p className="flex items-center justify-between rounded-2xl bg-black/[0.03] px-4 py-3 text-sm">
                <b>{p.stock}{Object.keys(p.sizeStock).length ? ` (${Object.entries(p.sizeStock).map(([k, v]) => `${k}:${v}`).join(" ")})` : ""}</b>
                <a href={`/admin/inventory/${p.id}`} className="text-xs font-semibold text-[#5A1A2B]">Manage</a>
              </p>
            </div>
          ) : (
            <label>
              <span className="label">Opening stock</span>
              <input name="stock" type="number" min={0} defaultValue={10} className="input" />
            </label>
          )}
        </section>
        <section className="card grid gap-4 sm:grid-cols-4">
          <label>
            <span className="label">SKU</span>
            <input name="sku" defaultValue={p?.sku ?? ""} maxLength={40} placeholder="GV-SS-0142" className="input font-mono" />
          </label>
          <label>
            <span className="label">Packed weight (g)</span>
            <input name="weightGrams" type="number" min={50} max={30000} defaultValue={p?.weightGrams ?? 800} className="input" />
          </label>
          <label>
            <span className="label">HSN code (GST)</span>
            <input name="hsn" defaultValue={p?.hsn ?? "6204"} maxLength={10} className="input font-mono" />
          </label>
          <label>
            <span className="label">Low-stock alert at</span>
            <input name="lowStock" type="number" min={0} max={999} defaultValue={p?.lowStock ?? 3} className="input" />
          </label>
        </section>
        <section className="card space-y-4">
          <p className="font-semibold">Sizes & making</p>
          <div>
            <span className="label">Sizes offered (leave all unticked for one-size pieces like dupattas)</span>
            <div className="mt-1 flex flex-wrap gap-2">
              {SIZES.map((sz) => (
                <label key={sz} className="flex items-center gap-1.5 rounded-full bg-black/5 px-3 py-1.5 text-sm">
                  <input type="checkbox" name="sizes" value={sz} defaultChecked={p ? p.sizes.includes(sz) : true} className="accent-[#5A1A2B]" /> {sz}
                </label>
              ))}
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="customSize" defaultChecked={p?.customSize ?? true} className="accent-[#5A1A2B]" /> Offer custom sizing (shopper enters measurements)
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="madeToOrder" defaultChecked={p?.madeToOrder ?? true} className="accent-[#5A1A2B]" /> Made to order (stock is ignored)
            </label>
            <label>
              <span className="label">Dispatch in (working days)</span>
              <input name="dispatchDays" type="number" min={1} max={60} defaultValue={p?.dispatchDays ?? 10} className="input" />
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              <span className="label">Set includes</span>
              <input name="pieces" defaultValue={p?.pieces ?? "Kurta, Salwar, Dupatta"} className="input" />
            </label>
            <label>
              <span className="label">Work / embroidery</span>
              <input name="work" defaultValue={p?.work} placeholder="Gota patti and dabka" className="input" />
            </label>
            <label>
              <span className="label">Care</span>
              <input name="care" defaultValue={p?.care ?? "Dry clean only"} className="input" />
            </label>
            <label>
              <span className="label">Model info</span>
              <input name="modelInfo" defaultValue={p?.modelInfo} placeholder={'Model is 5\'6" and wears size S'} className="input" />
            </label>
          </div>
        </section>
      </div>
      <div className="space-y-6">
        <section className="card space-y-4">
          <label className="block">
            <span className="label">Status</span>
            <select name="status" defaultValue={p?.status ?? "active"} className="input">
              <option value="active">Active (visible in store)</option>
              <option value="draft">Draft (hidden)</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="featured" defaultChecked={p?.featured} className="accent-[#5A1A2B]" /> Featured
          </label>
          <label className="block">
            <span className="label">Category</span>
            <select name="categoryId" defaultValue={p?.categoryId ?? ""} className="input">
              <option value="">— None —</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">Type</span>
            <select name="kind" defaultValue={p?.kind ?? "suit"} className="input">
              {KINDS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">Work style (filter + art fallback)</span>
            <select name="pattern" defaultValue={p?.pattern ?? "plain"} className="input">
              {[...(p && !PATTERNS.some(([v]) => v === p.pattern) ? [[p.pattern, p.pattern] as [string, string]] : []), ...PATTERNS].map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className="label">Fabric</span>
              <input name="fabric" defaultValue={p?.fabric ?? "Chanderi silk"} className="input" />
            </label>
            <label>
              <span className="label">Occasion</span>
              <input name="occasion" defaultValue={p?.occasion ?? "Festive"} className="input" />
            </label>
          </div>
          <label className="block">
            <span className="label">Tags (comma separated)</span>
            <input name="tags" defaultValue={p?.tags.join(", ")} className="input" />
          </label>
        </section>
        <section className="card">
          <p className="label">Colours (used for the illustrated fallback when there is no photo)</p>
          <div className="mt-2 grid grid-cols-3 gap-3 text-xs">
            {(["body", "border", "accent"] as const).map((k) => (
              <label key={k} className="flex flex-col items-center gap-1 capitalize">
                <input type="color" name={k} defaultValue={p?.colors[k] ?? { body: "#5A1A2B", border: "#D4B06A", accent: "#5A1A2B" }[k]} className="h-10 w-full cursor-pointer rounded-lg" />
                {k}
              </label>
            ))}
          </div>
        </section>
      </div>
    </ActionForm>
  );
}
