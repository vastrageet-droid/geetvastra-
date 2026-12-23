import { getHomeConfig } from "./home";
import { liveSale } from "./sales";
import { getFacets, listCategories } from "./store";

export type MenuData = {
  categories: { name: string; slug: string; count: number }[];
  occasions: string[];
  featured: { href: string; label: string }[];
  sale: { name: string; percent: number } | null;
};

/** Everything the header's dropdowns need, built on the server from live data. */
export async function getMenu(): Promise<MenuData> {
  const [cats, facets, home, sale] = await Promise.all([listCategories(), getFacets(), getHomeConfig(), liveSale()]);
  return {
    categories: cats.filter((c) => c.productCount > 0).map((c) => ({ name: c.name, slug: c.slug, count: c.productCount })),
    occasions: facets.occasions.filter(Boolean).slice(0, 8),
    // the admin's "Store menu" links (Admin → Homepage) appear as the Featured column
    featured: home.nav.links.filter((l) => l.href !== "/" && l.href !== "/shop").slice(0, 8),
    sale: sale ? { name: sale.name, percent: sale.percent } : null,
  };
}
