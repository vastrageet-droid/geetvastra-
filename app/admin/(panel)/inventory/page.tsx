import { and, asc, count, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import Link from "next/link";
import { importStock } from "@/app/actions/inventory";
import { StockEditor } from "@/components/admin/inventory";
import { Pager, PageTitle } from "@/components/admin/table";
import { ActionForm, TableFilters } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";
import { getDb, schema as s } from "@/lib/db";

const PER = 25;

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("products");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const db = await getDb();
  const where: SQL[] = [];
  const type = sp.type ?? "rts";
  if (type === "rts") where.push(eq(s.products.madeToOrder, false));
  if (type === "mto") where.push(eq(s.products.madeToOrder, true));
  if (sp.q) where.push(or(ilike(s.products.name, `%${sp.q}%`), ilike(s.products.sku, `%${sp.q}%`), ilike(s.products.slug, `%${sp.q}%`))!);
  if (sp.level === "low") where.push(sql`${s.products.stock} <= ${s.products.lowStock} and ${s.products.stock} > 0`);
  if (sp.level === "out") where.push(sql`(${s.products.stock} = 0 or exists (select 1 from jsonb_each_text(${s.products.sizeStock}) e where e.value::int = 0))`);
  const w = where.length ? and(...where) : undefined;
  const [rows, [{ n }], [sum]] = await Promise.all([
    db.select().from(s.products).where(w).orderBy(asc(s.products.stock), asc(s.products.name)).limit(PER).offset((page - 1) * PER),
    db.select({ n: count() }).from(s.products).where(w),
    db
      .select({
        units: sql<number>`coalesce(sum(${s.products.stock}) filter (where not ${s.products.madeToOrder}), 0)::int`,
        value: sql<number>`coalesce(sum(${s.products.stock} * ${s.products.price}) filter (where not ${s.products.madeToOrder}), 0)::bigint`,
        low: sql<number>`count(*) filter (where not ${s.products.madeToOrder} and ${s.products.stock} <= ${s.products.lowStock} and ${s.products.stock} > 0)::int`,
        out: sql<number>`count(*) filter (where not ${s.products.madeToOrder} and ${s.products.stock} = 0)::int`,
      })
      .from(s.products),
  ]);
  const tiles = [
    ["Ready-to-ship units", Number(sum.units).toLocaleString("en-IN")],
    ["Stock value (at price)", "₹" + Number(sum.value).toLocaleString("en-IN")],
    ["Running low", String(sum.low)],
    ["Sold out", String(sum.out)],
  ];
  return (
    <div>
      <PageTitle count={n} actions={<a href="/admin/inventory/export" className="rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-black/10 hover:bg-white">Export stock CSV</a>}>
        Inventory
      </PageTitle>
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map(([k, v]) => (
          <div key={k} className="card !p-4">
            <p className="text-xs text-[#6E5C57]">{k}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{v}</p>
          </div>
        ))}
      </div>
      <TableFilters
        q={sp.q}
        selects={[
          { name: "type", value: type, options: [["rts", "Ready to ship"], ["mto", "Made to order"], ["all", "All products"]] },
          { name: "level", value: sp.level ?? "", options: [["", "Any level"], ["low", "Running low"], ["out", "Sold out (any size)"]] },
        ]}
      />
      <div className="card mt-5 overflow-x-auto !p-0">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="border-b border-black/5 text-left text-xs text-[#6E5C57]">
            <tr>
              <th className="p-4 font-medium">Product</th>
              <th className="p-4 font-medium">Type</th>
              <th className="p-4 font-medium">Stock</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const low = !p.madeToOrder && p.stock <= p.lowStock;
              return (
                <tr key={p.id} className="border-b border-black/5 align-top last:border-0">
                  <td className="p-4">
                    <Link href={`/admin/products/${p.id}`} className="font-semibold hover:text-[#5A1A2B]">
                      {p.name}
                    </Link>
                    <p className="text-xs text-[#A2918B]">
                      {p.sku || p.slug} ·{" "}
                      <Link href={`/admin/inventory/${p.id}`} className="underline">
                        history
                      </Link>
                    </p>
                    {low && <span className={"mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold " + (p.stock === 0 ? "bg-[#FEE2E2] text-[#991B1B]" : "bg-[#FEF3C7] text-[#92400E]")}>{p.stock === 0 ? "Sold out" : `Low · ${p.stock} left`}</span>}
                  </td>
                  <td className="p-4 text-xs text-[#6E5C57]">{p.madeToOrder ? "Made to order (stock optional)" : "Ready to ship"}</td>
                  <td className="p-4">
                    <StockEditor p={{ id: p.id, stock: p.stock, lowStock: p.lowStock, sizes: p.sizes, sizeStock: p.sizeStock }} />
                  </td>
                </tr>
              );
            })}
            {!rows.length && (
              <tr>
                <td colSpan={3} className="p-10 text-center text-[#6E5C57]">
                  Nothing here.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pager page={page} total={n} per={PER} sp={sp} />
      <div className="card mt-6 max-w-xl">
        <p className="font-bold">Import stock from CSV</p>
        <p className="mt-1 text-xs text-[#6E5C57]">
          Columns: <code>sku_or_slug,size,qty</code>. Leave size empty for one-size products. Counts are set exactly (not added). Every change is recorded in the history.
        </p>
        <ActionForm action={importStock} submit="Import" className="mt-3">
          <input type="file" name="file" accept=".csv,text/csv" required className="text-sm" />
        </ActionForm>
      </div>
    </div>
  );
}
