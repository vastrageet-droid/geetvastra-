import { and, eq, inArray } from "drizzle-orm";
import { getDb, schema as s } from "@/lib/db";
import { listProducts } from "@/lib/store";

/** Product cards by id or slug — used by the guest wishlist and "recently viewed" (both live on the device). */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const nums = (sp.get("ids") ?? "").split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 60);
  const slugs = (sp.get("slugs") ?? "").split(",").map((x) => x.trim()).filter(Boolean).slice(0, 24);
  let ids = nums;
  if (slugs.length) {
    const db = await getDb();
    const rows = await db.select({ id: s.products.id, slug: s.products.slug }).from(s.products).where(and(inArray(s.products.slug, slugs), eq(s.products.status, "active")));
    ids = slugs.map((sl) => rows.find((r) => r.slug === sl)?.id).filter((x): x is number => !!x);
  }
  if (!ids.length) return Response.json({ items: [] });
  const { items } = await listProducts({ ids });
  const ordered = ids.map((id) => items.find((p) => p.id === id)).filter((p) => !!p);
  return Response.json(
    {
      items: ordered.map((p) => ({ id: p.id, slug: p.slug, name: p.name, line: p.line, price: p.price, mrp: p.mrp, stock: p.stock, rating: p.rating, reviewCount: p.reviewCount, occasion: p.occasion, kind: p.kind, pattern: p.pattern, colors: p.colors, images: p.images })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
