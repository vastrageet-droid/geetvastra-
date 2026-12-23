import { count, desc, eq } from "drizzle-orm";
import { deleteSale, endSaleNow, saveSale, startSaleNow } from "@/app/actions/admin-extra";
import { PageTitle, dtt } from "@/components/admin/table";
import { ActionButton, ActionForm } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";
import { getDb, schema as s } from "@/lib/db";
import { syncSales } from "@/lib/sales";
import { listCategories } from "@/lib/store";

type Sale = typeof s.sales.$inferSelect;
type Cat = { id: number; name: string };

/** yyyy-MM-ddTHH:mm in IST for datetime-local inputs */
const ist = (d: Date) => new Date(d.getTime() + 5.5 * 3600e3).toISOString().slice(0, 16);

export default async function Page() {
  await requireStaff("coupons");
  await syncSales(true);
  const db = await getDb();
  const [rows, cats, counts] = await Promise.all([
    db.select().from(s.sales).orderBy(desc(s.sales.startsAt)),
    listCategories(false),
    db.select({ id: s.saleItems.saleId, n: count() }).from(s.saleItems).groupBy(s.saleItems.saleId),
  ]);
  const items = new Map(counts.map((c) => [c.id, c.n]));
  const C: Cat[] = cats.map((c) => ({ id: c.id, name: c.name }));
  const badge: Record<string, string> = { live: "bg-[#DCFCE7] text-[#166534]", scheduled: "bg-[#DBEAFE] text-[#1E40AF]", ended: "bg-[#F2EBE0] text-[#3F2A2C]" };
  return (
    <div>
      <PageTitle count={rows.length}>Sales</PageTitle>
      <p className="-mt-3 mb-6 max-w-3xl text-sm text-[#6E5C57]">
        Schedule a sale and prices drop automatically when it starts: the old price shows struck through, the sale banner and countdown appear on the site, and <code>/sale</code> lists everything on offer. Prices go back when it ends.
      </p>
      <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
        <div className="space-y-3" data-testid="sale-list">
          {rows.map((x) => (
            <details key={x.id} className="card !p-0">
              <summary className="flex cursor-pointer flex-wrap items-center gap-3 p-5">
                <span className={"rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize " + badge[x.status]}>{x.status}</span>
                <span className="flex-1 font-semibold">
                  {x.name} · {x.percent}% off
                </span>
                <span className="text-xs text-[#6E5C57]">
                  {dtt(x.startsAt)} → {dtt(x.endsAt)}
                  {x.status !== "scheduled" && ` · ${items.get(x.id) ?? 0} products`}
                </span>
              </summary>
              <div className="space-y-3 border-t border-black/5 p-5">
                {x.status !== "ended" && (
                  <ActionForm action={saveSale} submit="Save sale">
                    <SaleFields x={x} cats={C} />
                  </ActionForm>
                )}
                <div className="flex justify-end gap-4">
                  {x.status === "scheduled" && <ActionButton action={startSaleNow.bind(null, x.id)}>Start now</ActionButton>}
                  {x.status !== "ended" && (
                    <ActionButton action={endSaleNow.bind(null, x.id)} confirm={`End "${x.name}" now? Prices go back to normal.`} className="text-[#B91C1C]">
                      End now
                    </ActionButton>
                  )}
                  {x.status !== "live" && (
                    <ActionButton action={deleteSale.bind(null, x.id)} confirm={`Delete "${x.name}"?`} className="text-[#B91C1C]">
                      Delete
                    </ActionButton>
                  )}
                </div>
              </div>
            </details>
          ))}
          {!rows.length && <p className="card text-center text-[#6E5C57]">No sales yet.</p>}
        </div>
        <div className="card h-fit">
          <p className="mb-4 text-lg font-bold">New sale</p>
          <ActionForm action={saveSale} submit="Schedule sale" resetOnOk>
            <SaleFields cats={C} />
          </ActionForm>
        </div>
      </div>
    </div>
  );
}

function SaleFields({ x, cats }: { x?: Sale; cats: Cat[] }) {
  const live = x?.status === "live";
  const now = new Date();
  return (
    <div className="grid grid-cols-2 gap-3">
      <input type="hidden" name="id" value={x?.id ?? ""} />
      <label className="col-span-2">
        <span className="label">Name</span>
        <input name="name" defaultValue={x?.name} required placeholder="Diwali Sale" className="input" />
      </label>
      <label>
        <span className="label">Discount %</span>
        <input name="percent" type="number" min={1} max={90} defaultValue={x?.percent ?? 20} required disabled={live} className="input" />
        {live && <input type="hidden" name="percent" value={x.percent} />}
      </label>
      <label>
        <span className="label">Applies to</span>
        <select name="scope" defaultValue={x?.scope ?? "all"} disabled={live} className="input">
          <option value="all">Whole store</option>
          <option value="categories">Categories</option>
          <option value="products">Specific products</option>
        </select>
        {live && <input type="hidden" name="scope" value={x.scope} />}
      </label>
      <label>
        <span className="label">Starts (IST)</span>
        <input name="startsAt" type="datetime-local" defaultValue={ist(x?.startsAt ?? now)} required disabled={live} className="input" />
        {live && <input type="hidden" name="startsAt" value={ist(x.startsAt)} />}
      </label>
      <label>
        <span className="label">Ends (IST)</span>
        <input name="endsAt" type="datetime-local" defaultValue={ist(x?.endsAt ?? new Date(now.getTime() + 7 * 864e5))} required className="input" />
      </label>
      <fieldset className="col-span-2" disabled={live}>
        <span className="label">Categories (if "Categories")</span>
        <div className="mt-1 flex flex-wrap gap-2">
          {cats.map((c) => (
            <label key={c.id} className="flex items-center gap-1.5 rounded-full bg-black/[0.04] px-3 py-1 text-xs">
              <input type="checkbox" name="categoryIds" value={c.id} defaultChecked={x?.categoryIds.includes(c.id)} className="accent-[#5A1A2B]" /> {c.name}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="col-span-2">
        <span className="label">Product slugs (if "Specific products")</span>
        <input name="productSlugs" defaultValue={x?.productSlugs.join(", ")} disabled={live} placeholder="rani-pink-patiala, sindoor-gota-suit" className="input font-mono text-xs" />
      </label>
      <label className="col-span-2">
        <span className="label">Banner text</span>
        <input name="banner" defaultValue={x?.banner} maxLength={140} placeholder="Diwali Sale: 25% off everything" className="input" />
      </label>
      {live && <p className="col-span-2 text-xs text-[#6E5C57]">This sale is live: you can change its name, banner and end time.</p>}
    </div>
  );
}
