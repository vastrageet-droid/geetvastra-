import { eq } from "drizzle-orm";
import { getUser } from "@/lib/auth";
import { getDb, schema as s } from "@/lib/db";

const TYPES = new Set(["page_view", "product_view", "add_to_cart", "search", "checkout_start"]);

export async function POST(req: Request) {
  try {
    const b = (await req.json()) as { type?: string; path?: string; slug?: string; q?: string; sessionId?: string };
    if (!b.type || !TYPES.has(b.type)) return new Response(null, { status: 204 });
    const db = await getDb();
    let productId: number | null = null;
    if (b.slug) {
      const p = await db.query.products.findFirst({ where: eq(s.products.slug, String(b.slug).slice(0, 120)), columns: { id: true } });
      productId = p?.id ?? null;
    }
    const u = await getUser();
    await db.insert(s.events).values({
      type: b.type,
      path: b.path ? String(b.path).slice(0, 200) : null,
      productId,
      sessionId: b.sessionId ? String(b.sessionId).slice(0, 64) : null,
      userId: u?.id ?? null,
      meta: b.q ? { q: String(b.q).slice(0, 100) } : null,
    });
  } catch {}
  return new Response(null, { status: 204 });
}
