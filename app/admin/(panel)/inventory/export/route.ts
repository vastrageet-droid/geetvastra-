import { asc } from "drizzle-orm";
import { requireStaff } from "@/lib/auth";
import { getDb, schema as s } from "@/lib/db";

const q = (v: string | number) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));

/** Stock in the same format the import accepts (one row per size). */
export async function GET() {
  await requireStaff("products");
  const rows = await (await getDb()).select().from(s.products).orderBy(asc(s.products.name));
  const out = ["sku_or_slug,size,qty,name,type"];
  for (const p of rows) {
    const key = p.sku || p.slug;
    const sizes = Object.entries(p.sizeStock);
    if (sizes.length) for (const [z, n] of sizes) out.push([key, z, n, p.name, p.madeToOrder ? "made-to-order" : "ready"].map(q).join(","));
    else out.push([key, "", p.stock, p.name, p.madeToOrder ? "made-to-order" : "ready"].map(q).join(","));
  }
  return new Response(out.join("\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="geetvastra-stock-${new Date().toISOString().slice(0, 10)}.csv"` } });
}
