import { and, asc, count, desc, eq, ilike, lte, or, type SQL } from "drizzle-orm";
import Link from "next/link";
import { setProductStatus } from "@/app/actions/admin";
import { ProductArt } from "@/components/store/ui";
import { ActionButton, StockInput, TableFilters } from "@/components/admin/ui";
import { BulkBar } from "@/components/admin/bulk";
import { Pager } from "@/components/admin/table";
import { requireStaff } from "@/lib/auth";
import { inr } from "@/lib/data";
import { getDb, schema as s } from "@/lib/db";
import { listCategories } from "@/lib/store";

const PER = 20;

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("products");
  const sp = await searchParams;
  const db = await getDb();
  const page = Math.max(1, Number(sp.page) || 1);
  const where: SQL[] = [];
  if (sp.q) where.push(or(ilike(s.products.name, `%${sp.q}%`), ilike(s.products.slug, `%${sp.q}%`), ilike(s.products.sku, `%${sp.q}%`))!);
  if (sp.status === "active" || sp.status === "draft") where.push(eq(s.products.status, sp.status));
  if (sp.stock === "low") where.push(lte(s.products.stock, 3));
  if (sp.stock === "out") where.push(eq(s.products.stock, 0));
  if (sp.cat) where.push(eq(s.products.categoryId, Number(sp.cat)));
  const w = where.length ? and(...where) : undefined;
  const order = sp.sort === "stock" ? asc(s.products.stock) : sp.sort === "price" ? desc(s.products.price) : desc(s.products.updatedAt);
  const [rows, [{ n }], cats] = await Promise.all([
    db.query.products.findMany({ where: w, orderBy: [order, asc(s.products.id)], limit: PER, offset: (page - 1) * PER, with: { category: true } }),
    db.select({ n: count() }).from(s.products).where(w),
    listCategories(false),
  ]);
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold tracking-tight">
          Products <span className="text-lg font-medium text-[#A2918B]">{n}</span>
        </h1>
        <div className="flex gap-2">
          <a href="/admin/products/export" className="rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-black/10 hover:bg-white">
            Export CSV
          </a>
          <Link href="/admin/products/new" className="btn-pink">
            Add product <span className="knob">+</span>
          </Link>
        </div>
      </div>
      <div className="mt-5">
        <TableFilters
          q={sp.q}
          selects={[
            { name: "cat", value: sp.cat ?? "", options: [["", "All categories"], ...cats.map((c) => [String(c.id), c.name] as [string, string])] },
            { name: "status", value: sp.status ?? "", options: [["", "Any status"], ["active", "Active"], ["draft", "Draft"]] },
            { name: "stock", value: sp.stock ?? "", options: [["", "Any stock"], ["low", "Low (≤3)"], ["out", "Out of stock"]] },
            { name: "sort", value: sp.sort ?? "", options: [["", "Recently updated"], ["stock", "Stock: low first"], ["price", "Price: high first"]] },
          ]}
        />
      </div>
      <div className="mt-4">
        <BulkBar categories={cats.map((c) => ({ id: c.id, name: c.name }))} />
      </div>
      <div className="card mt-3 overflow-x-auto !p-0">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-black/5 text-left text-xs text-[#6E5C57]">
            <tr>
              <th className="w-10 p-4" />
              <th className="p-4 font-medium">Product</th>
              <th className="p-4 font-medium">Category</th>
              <th className="p-4 text-right font-medium">Price</th>
              <th className="p-4 font-medium">Stock</th>
              <th className="p-4 font-medium">Status</th>
              <th className="p-4" />
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} className="border-b border-black/5 last:border-0 hover:bg-[#FBF8F2]">
                <td className="p-3 pl-4">
                  <input type="checkbox" form="bulk-form" name="ids" value={p.id} className="h-4 w-4 accent-[#5A1A2B]" aria-label={`Select ${p.name}`} />
                </td>
                <td className="p-3">
                  <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3">
                    <span className="relative h-14 w-11 shrink-0 overflow-hidden rounded-lg bg-[#F2EBE0]">
                      <ProductArt p={p} sizes="44px" />
                    </span>
                    <span>
                      <span className="block font-semibold hover:text-[#5A1A2B]">{p.name}</span>
                      <span className="block text-xs text-[#A2918B]">
                        {p.slug}
                        {p.featured && " · featured"}
                      </span>
                    </span>
                  </Link>
                </td>
                <td className="p-3 text-[#58423F]">{p.category?.name ?? "—"}</td>
                <td className="p-3 text-right tabular-nums">{inr(p.price)}</td>
                <td className="p-3">
                  {Object.keys(p.sizeStock).length ? (
                    <Link href={`/admin/inventory/${p.id}`} className="text-xs">
                      <b className="text-sm">{p.stock}</b> <span className="text-[#6E5C57]">by size</span>
                    </Link>
                  ) : (
                    <StockInput key={p.stock} id={p.id} stock={p.stock} />
                  )}
                  {p.mrp && p.mrp > p.price && <span className="ml-1 rounded bg-[#F5ECE8] px-1.5 text-[10px] font-bold text-[#5A1A2B]">SALE</span>}
                </td>
                <td className="p-3">
                  <span className={"rounded-full px-2.5 py-0.5 text-[11px] font-bold " + (p.status === "active" ? "bg-[#DCFCE7] text-[#166534]" : "bg-[#F2EBE0] text-[#3F2A2C]")}>
                    {p.status === "active" ? "Active" : "Draft"}
                  </span>
                </td>
                <td className="p-3 text-right">
                  <ActionButton action={setProductStatus.bind(null, p.id, p.status === "active" ? "draft" : "active")}>{p.status === "active" ? "Unpublish" : "Publish"}</ActionButton>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={7} className="p-10 text-center text-[#6E5C57]">
                  No products match.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pager page={page} total={n} per={PER} sp={sp} />
    </div>
  );
}
