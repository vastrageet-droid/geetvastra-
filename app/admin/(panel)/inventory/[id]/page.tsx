import { ArrowLeft } from "lucide-react";
import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StockEditor } from "@/components/admin/inventory";
import { dtt } from "@/components/admin/table";
import { requireStaff } from "@/lib/auth";
import { getDb, schema as s } from "@/lib/db";

const REASON: Record<string, string> = { order: "Sold", cancel: "Order cancelled", return: "Returned", manual: "Correction", restock: "New stock", import: "CSV import", count: "Stock count" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff("products");
  const id = Number((await params).id) || 0;
  const db = await getDb();
  const p = await db.query.products.findFirst({ where: eq(s.products.id, id) });
  if (!p) notFound();
  const moves = await db
    .select({ m: s.stockMovements, number: s.orders.number })
    .from(s.stockMovements)
    .leftJoin(s.orders, eq(s.orders.id, s.stockMovements.orderId))
    .where(eq(s.stockMovements.productId, id))
    .orderBy(desc(s.stockMovements.createdAt), desc(s.stockMovements.id))
    .limit(200);
  return (
    <div className="space-y-6">
      <Link href="/admin/inventory" className="text-sm text-[#6E5C57]">
        <ArrowLeft size={14} className="inline-block -mt-0.5" aria-hidden /> Inventory
      </Link>
      <h1 className="text-3xl font-extrabold tracking-tight">{p.name}</h1>
      <div className="card">
        <p className="mb-3 text-sm font-semibold">Current stock · {p.madeToOrder ? "made to order" : "ready to ship"}</p>
        <StockEditor p={{ id: p.id, stock: p.stock, lowStock: p.lowStock, sizes: p.sizes, sizeStock: p.sizeStock }} />
      </div>
      <div className="card !p-0">
        <p className="p-5 font-bold">History</p>
        <table className="w-full text-sm" data-testid="stock-history">
          <thead className="border-y border-black/5 text-left text-xs text-[#6E5C57]">
            <tr>
              <th className="p-3 font-medium">When</th>
              <th className="p-3 font-medium">Change</th>
              <th className="p-3 font-medium">Size</th>
              <th className="p-3 text-right font-medium">Change</th>
              <th className="p-3 text-right font-medium">After</th>
              <th className="p-3 font-medium">By / note</th>
            </tr>
          </thead>
          <tbody>
            {moves.map(({ m, number }) => (
              <tr key={m.id} className="border-b border-black/5 last:border-0">
                <td className="p-3 text-[#6E5C57]">{dtt(m.createdAt)}</td>
                <td className="p-3">
                  {REASON[m.reason] ?? m.reason}
                  {number && (
                    <Link href={`/admin/orders/${number}`} className="ml-1 text-xs text-[#5A1A2B]">
                      {number}
                    </Link>
                  )}
                </td>
                <td className="p-3">{m.size || "—"}</td>
                <td className={"p-3 text-right font-semibold tabular-nums " + (m.delta > 0 ? "text-[#15803D]" : "text-[#B91C1C]")}>
                  {m.delta > 0 ? "+" : ""}
                  {m.delta}
                </td>
                <td className="p-3 text-right tabular-nums">{m.after}</td>
                <td className="p-3 text-xs text-[#6E5C57]">
                  {m.userName ?? (m.orderId ? "Customer" : "")}
                  {m.note ? ` · ${m.note}` : ""}
                </td>
              </tr>
            ))}
            {!moves.length && (
              <tr>
                <td colSpan={6} className="p-8 text-center text-[#6E5C57]">
                  No stock changes recorded yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
