import { desc } from "drizzle-orm";
import { deleteCoupon, saveCoupon } from "@/app/actions/admin";
import { PageTitle, dt } from "@/components/admin/table";
import { ActionButton, ActionForm } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";
import { inr } from "@/lib/data";
import { getDb, schema as s } from "@/lib/db";

type Coupon = typeof s.coupons.$inferSelect;
type Cat = { id: number; name: string };

export default async function Page() {
  await requireStaff("coupons");
  const db = await getDb();
  const rows = await db.select().from(s.coupons).orderBy(desc(s.coupons.id));
  const cats = await db.select({ id: s.categories.id, name: s.categories.name }).from(s.categories).orderBy(s.categories.name);
  const now = new Date();
  return (
    <div>
      <PageTitle count={rows.length}>Coupons</PageTitle>
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-3">
          {rows.map((c) => {
            const expired = c.expiresAt && c.expiresAt < now;
            const usedUp = c.usageLimit != null && c.used >= c.usageLimit;
            const state = !c.active ? "Paused" : expired ? "Expired" : usedUp ? "Used up" : c.startsAt && c.startsAt > now ? "Scheduled" : "Live";
            return (
              <details key={c.id} className="card !p-0">
                <summary className="flex cursor-pointer flex-wrap items-center gap-4 p-5">
                  <span className="rounded-lg border-2 border-dashed border-[#5A1A2B]/40 px-3 py-1 font-mono font-bold tracking-wider">{c.code}</span>
                  <span className="flex-1 text-sm">
                    {c.type === "shipping" ? "Free shipping" : c.type === "percent" ? `${c.value}% off` : `${inr(c.value)} off`}
                    {c.appliesTo !== "all" && <span className="text-[#6E5C57]"> · {c.appliesTo === "categories" ? `${c.categoryIds.length} categor${c.categoryIds.length === 1 ? "y" : "ies"}` : `${c.productSlugs.length} product${c.productSlugs.length === 1 ? "" : "s"}`}</span>}
                    {c.firstOrderOnly && <span className="text-[#6E5C57]"> · first order</span>}
                    {c.perUserLimit != null && <span className="text-[#6E5C57]"> · {c.perUserLimit}/customer</span>}
                    {!c.public && <span className="text-[#6E5C57]"> · hidden</span>}
                    {c.minOrder > 0 && <span className="text-[#6E5C57]"> · min {inr(c.minOrder)}</span>}
                    {c.maxDiscount && <span className="text-[#6E5C57]"> · max {inr(c.maxDiscount)}</span>}
                  </span>
                  <span className="text-xs text-[#6E5C57]">
                    Used {c.used}
                    {c.usageLimit != null && ` / ${c.usageLimit}`} · expires {dt(c.expiresAt)}
                  </span>
                  <span className={"rounded-full px-2.5 py-0.5 text-[11px] font-bold " + (state === "Live" ? "bg-[#DCFCE7] text-[#166534]" : "bg-[#F2EBE0] text-[#3F2A2C]")}>{state}</span>
                </summary>
                <div className="border-t border-black/5 p-5">
                  <ActionForm action={saveCoupon} submit="Save coupon">
                    <CouponFields c={c} cats={cats} />
                  </ActionForm>
                  <div className="mt-3 text-right">
                    <ActionButton action={deleteCoupon.bind(null, c.id)} confirm={`Delete ${c.code}?`} className="text-[#B91C1C]">
                      Delete
                    </ActionButton>
                  </div>
                </div>
              </details>
            );
          })}
        </div>
        <div className="card h-fit">
          <p className="mb-4 text-lg font-bold">New coupon</p>
          <ActionForm action={saveCoupon} submit="Create coupon" resetOnOk>
            <CouponFields cats={cats} />
          </ActionForm>
        </div>
      </div>
    </div>
  );
}

function CouponFields({ c, cats }: { c?: Coupon; cats: Cat[] }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <input type="hidden" name="id" value={c?.id ?? ""} />
      <label className="col-span-2">
        <span className="label">Code</span>
        <input name="code" defaultValue={c?.code} required className="input font-mono uppercase" />
      </label>
      <label>
        <span className="label">Type</span>
        <select name="type" defaultValue={c?.type ?? "percent"} className="input">
          <option value="percent">Percent</option>
          <option value="flat">Flat ₹</option>
          <option value="shipping">Free shipping</option>
        </select>
      </label>
      <label>
        <span className="label">Value (% or ₹)</span>
        <input name="value" type="number" min={0} defaultValue={c?.value} placeholder="0 for free shipping" className="input" />
      </label>
      <label className="col-span-2">
        <span className="label">Applies to</span>
        <select name="appliesTo" defaultValue={c?.appliesTo ?? "all"} className="input">
          <option value="all">Whole order</option>
          <option value="categories">Only these categories</option>
          <option value="products">Only these products</option>
        </select>
      </label>
      <fieldset className="col-span-2">
        <span className="label">Categories (when limited to categories)</span>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {cats.map((k) => (
            <label key={k.id} className="flex items-center gap-1.5 text-sm">
              <input type="checkbox" name="categoryIds" value={k.id} defaultChecked={c?.categoryIds.includes(k.id)} className="accent-[#5A1A2B]" /> {k.name}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="col-span-2">
        <span className="label">Product slugs (when limited to products), comma separated</span>
        <input name="productSlugs" defaultValue={c?.productSlugs.join(", ")} placeholder="rani-anarkali, gulnaar-sharara" className="input font-mono text-xs" />
      </label>
      <label>
        <span className="label">Min order ₹</span>
        <input name="minOrder" type="number" min={0} defaultValue={c?.minOrder ?? 0} className="input" />
      </label>
      <label>
        <span className="label">Max discount ₹</span>
        <input name="maxDiscount" type="number" min={0} defaultValue={c?.maxDiscount ?? ""} className="input" />
      </label>
      <label>
        <span className="label">Usage limit</span>
        <input name="usageLimit" type="number" min={0} defaultValue={c?.usageLimit ?? ""} placeholder="unlimited" className="input" />
      </label>
      <label>
        <span className="label">Per customer</span>
        <input name="perUserLimit" type="number" min={1} defaultValue={c?.perUserLimit ?? ""} placeholder="unlimited" className="input" />
      </label>
      <label>
        <span className="label">Starts on</span>
        <input name="startsAt" type="date" defaultValue={c?.startsAt ? new Date(c.startsAt.getTime() + 19800000).toISOString().slice(0, 10) : ""} className="input" />
      </label>
      <label>
        <span className="label">Expires on</span>
        <input name="expiresAt" type="date" defaultValue={c?.expiresAt ? c.expiresAt.toISOString().slice(0, 10) : ""} className="input" />
      </label>
      <label className="col-span-2">
        <span className="label">Checkout label (optional)</span>
        <input name="description" defaultValue={c?.description} maxLength={80} placeholder="e.g. Extra 10% on lehengas" className="input" />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="active" defaultChecked={c?.active ?? true} className="accent-[#5A1A2B]" /> Active
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="firstOrderOnly" defaultChecked={c?.firstOrderOnly ?? false} className="accent-[#5A1A2B]" /> First order only
      </label>
      <label className="col-span-2 flex items-center gap-2 text-sm">
        <input type="checkbox" name="public" defaultChecked={c?.public ?? true} className="accent-[#5A1A2B]" /> Show in &ldquo;Available offers&rdquo; at checkout
      </label>
    </div>
  );
}
