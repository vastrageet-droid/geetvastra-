import { asc } from "drizzle-orm";
import { csv } from "@/components/admin/table";
import { can, getUser } from "@/lib/auth";
import { getDb, schema as s } from "@/lib/db";

export async function GET() {
  if (!can(await getUser(), "products")) return new Response("Forbidden", { status: 403 });
  const rows = await (await getDb()).query.products.findMany({ orderBy: asc(s.products.id), with: { category: true } });
  return csv(
    `geetvastra-products-${new Date().toISOString().slice(0, 10)}.csv`,
    ["id", "slug", "name", "category", "kind", "price", "mrp", "stock", "status", "featured", "pattern", "fabric", "occasion"],
    rows.map((p) => [p.id, p.slug, p.name, p.category?.name, p.kind, p.price, p.mrp, p.stock, p.status, p.featured ? "yes" : "no", p.pattern, p.fabric, p.occasion]),
  );
}
