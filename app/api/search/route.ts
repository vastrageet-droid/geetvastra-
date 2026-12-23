import { listProducts } from "@/lib/store";

export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return Response.json({ items: [] });
  const { items } = await listProducts({ q });
  return Response.json({ items: items.slice(0, 6).map((p) => ({ slug: p.slug, name: p.name, price: p.price, color: p.colors.body, image: p.images[0] ?? null })) });
}
