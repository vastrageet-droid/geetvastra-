import type { MetadataRoute } from "next";
import { eq } from "drizzle-orm";
import { getDb, schema as s } from "@/lib/db";

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

// Built per request: the catalogue changes from the admin, and the build must not open the database.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const db = await getDb();
  const [products, categories, posts] = await Promise.all([
    db.select({ slug: s.products.slug, updatedAt: s.products.updatedAt }).from(s.products).where(eq(s.products.status, "active")),
    db.select({ slug: s.categories.slug }).from(s.categories).where(eq(s.categories.active, true)),
    db.select({ slug: s.posts.slug, at: s.posts.publishedAt }).from(s.posts).where(eq(s.posts.status, "published")),
  ]);
  const page = (path: string, priority: number, lastModified?: Date) => ({ url: BASE + path, priority, lastModified });
  return [
    page("/", 1),
    page("/shop", 0.9),
    ...categories.map((c) => page(`/category/${c.slug}`, 0.8)),
    ...products.map((p) => page(`/product/${p.slug}`, 0.7, p.updatedAt)),
    page("/journal", 0.6),
    ...posts.map((p) => page(`/journal/${p.slug}`, 0.6, p.at ?? undefined)),
    ...["/appointments", "/stores", "/gift-cards", "/policies/faq"].map((x) => page(x, 0.5)),
    ...["/about", "/contact", "/policies/shipping", "/policies/returns", "/policies/size-guide", "/policies/privacy", "/policies/terms"].map((x) => page(x, 0.3)),
  ];
}
