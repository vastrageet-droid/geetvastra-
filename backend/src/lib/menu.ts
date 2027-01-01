import type { HomeConfig } from "@gv/shared/home-types";
import { getHomeConfig } from "./home";
import { liveSale } from "./sales";
import { getFacets, listCategories } from "./store";

export type MenuData = {
  categories: { name: string; slug: string; count: number }[];
  occasions: string[];
  featured: { href: string; label: string }[];
  menus: HomeConfig["nav"]["menus"];
  sale: { name: string; percent: number } | null;
};

/** Everything the header's dropdowns need, built on the server from live data. */
export async function getMenu(): Promise<MenuData> {
  const [cats, facets, home, sale] = await Promise.all([listCategories(), getFacets(), getHomeConfig(), liveSale()]);
  return {
    categories: cats.map((c) => ({ name: c.name, slug: c.slug, count: c.productCount })),
    occasions: facets.occasions.filter(Boolean).slice(0, 8),
    // plain links and dropdowns from Admin → Homepage → Store menu; `auto` groups start with every category
    featured: home.nav.links,
    menus: home.nav.menus.map((m) => ({ ...m, groups: m.groups.map((g) => (g.auto ? { ...g, links: [...cats.map((c) => ({ label: c.name, href: `/category/${c.slug}` })), ...g.links] } : g)) })),
    sale: sale ? { name: sale.name, percent: sale.percent } : null,
  };
}
