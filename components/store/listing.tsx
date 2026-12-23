import { ChevronLeft, ChevronRight, X } from "lucide-react";
import Link from "next/link";
import { getUser } from "@/lib/auth";
import { getFacets, listCategories, listProducts, PAGE_SIZE, wishlistIds, type Filters as F } from "@/lib/store";
import { Filters, PageTracker, ProductCard, SortSelect } from "./ui";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export function parseFilters(sp: SP, category?: string): F {
  const num = (k: string) => {
    const n = Number(one(sp[k]));
    return Number.isFinite(n) && n > 0 ? n : undefined;
  };
  return {
    q: one(sp.q)?.slice(0, 80),
    category: category ?? one(sp.category),
    occasion: one(sp.occasion),
    pattern: one(sp.pattern),
    min: num("min"),
    max: num("max"),
    inStock: one(sp.stock) === "1",
    ready: one(sp.ready) === "1",
    sale: one(sp.sale) === "1",
    fabric: one(sp.fabric)?.slice(0, 60),
    size: one(sp.size)?.slice(0, 10),
    sort: (one(sp.sort) as F["sort"]) ?? "new",
    page: num("page") ?? 1,
  };
}

export async function ProductListing({ sp, category, base }: { sp: SP; category?: string; base: string }) {
  const f = parseFilters(sp, category);
  const [res, cats, facets, user] = await Promise.all([listProducts(f), listCategories(), getFacets(), getUser()]);
  const wished = new Set(await wishlistIds(user?.id));
  const params = (drop: string[] = []) => new URLSearchParams(Object.entries(sp).flatMap(([k, v]) => (v && k !== "page" && !drop.includes(k) ? [[k, String(one(v))]] : [])));
  const pageHref = (p: number) => {
    const n = params();
    if (p > 1) n.set("page", String(p));
    const qs = n.toString();
    return qs ? `${base}?${qs}` : base;
  };
  const without = (k: string) => {
    const qs = params([k]).toString();
    return qs ? `${base}?${qs}` : base;
  };
  const catName = (slug?: string) => cats.find((c) => c.slug === slug)?.name ?? slug;
  const chips = [
    f.q && { k: "q", label: `“${f.q}”` },
    !category && f.category && { k: "category", label: catName(f.category) },
    f.occasion && { k: "occasion", label: f.occasion },
    f.size && { k: "size", label: `Size ${f.size}` },
    f.fabric && { k: "fabric", label: f.fabric },
    f.pattern && { k: "pattern", label: f.pattern },
    f.min && { k: "min", label: `From ₹${f.min.toLocaleString("en-IN")}` },
    f.max && { k: "max", label: `Up to ₹${f.max.toLocaleString("en-IN")}` },
    f.ready && { k: "ready", label: "Ready to ship" },
    f.inStock && { k: "stock", label: "In stock" },
  ].filter(Boolean) as { k: string; label: string }[];
  const from = res.total === 0 ? 0 : (res.page - 1) * PAGE_SIZE + 1;
  const to = Math.min(res.total, res.page * PAGE_SIZE);
  // 1 … 4 5 6 … 12
  const nums = Array.from({ length: res.pages }, (_, i) => i + 1).filter((p) => p === 1 || p === res.pages || Math.abs(p - res.page) <= 1);
  const pages = nums.flatMap((p, i) => (i > 0 && p - nums[i - 1] > 1 ? (["gap", p] as const) : ([p] as const)));
  return (
    <div className="mx-auto mt-8 grid max-w-7xl gap-10 md:grid-cols-[230px_1fr]">
      <PageTracker />
      <Filters categories={cats} occasions={facets.occasions} patterns={facets.patterns} fabrics={facets.fabrics} min={facets.min} max={facets.max} base={base} />
      <div>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-[#6E5C57]">
            {f.q && (
              <>
                Results for <b className="text-[#2B1018]">“{f.q}”</b> ·{" "}
              </>
            )}
            {res.total > PAGE_SIZE ? <>Showing {from}–{to} of {res.total} pieces</> : <>{res.total} piece{res.total === 1 ? "" : "s"}</>}
          </p>
          <SortSelect />
        </div>
        {chips.length > 0 && (
          <div className="mb-5 flex flex-wrap items-center gap-2" data-testid="active-filters">
            {chips.map((c) => (
              <Link key={c.k} href={without(c.k)} scroll={false} className="inline-flex items-center gap-1.5 rounded-full bg-[#2B1018] py-1 pl-3 pr-2 text-xs font-medium capitalize text-white hover:bg-[#3F2A2C]">
                {c.label} <X size={12} aria-label="remove" />
              </Link>
            ))}
            <Link href={base} className="text-xs font-semibold text-[#5A1A2B] hover:underline">
              Clear all
            </Link>
          </div>
        )}
        {res.items.length === 0 ? (
          <div className="card text-center">
            <p className="text-lg font-semibold">No suits match these filters.</p>
            <Link href={base} className="mt-3 inline-block text-sm font-semibold text-[#5A1A2B] hover:underline">
              Clear filters
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-5 gap-y-9 lg:grid-cols-3 xl:grid-cols-4">
            {res.items.map((p, i) => (
              <ProductCard key={p.id} p={p} wished={wished.has(p.id)} i={i} />
            ))}
          </div>
        )}
        {res.pages > 1 && (
          <nav className="mt-12 flex flex-wrap items-center justify-center gap-2" aria-label="Pagination" data-testid="pagination">
            {res.page > 1 ? (
              <Link href={pageHref(res.page - 1)} rel="prev" className="inline-flex h-10 items-center gap-1 rounded-full bg-white px-4 text-sm font-semibold hover:bg-black/5">
                <ChevronLeft size={15} aria-hidden /> Prev
              </Link>
            ) : (
              <span className="inline-flex h-10 items-center gap-1 rounded-full px-4 text-sm font-semibold text-[#A2918B]">
                <ChevronLeft size={15} aria-hidden /> Prev
              </span>
            )}
            {pages.map((p, i) =>
              p === "gap" ? (
                <span key={"g" + i} className="px-1 text-[#A2918B]">
                  …
                </span>
              ) : (
                <Link key={p} href={pageHref(p)} aria-current={p === res.page ? "page" : undefined} className={"grid h-10 w-10 place-items-center rounded-full text-sm font-semibold " + (p === res.page ? "bg-[#5A1A2B] text-white" : "bg-white hover:bg-black/5")}>
                  {p}
                </Link>
              ),
            )}
            {res.page < res.pages ? (
              <Link href={pageHref(res.page + 1)} rel="next" className="inline-flex h-10 items-center gap-1 rounded-full bg-white px-4 text-sm font-semibold hover:bg-black/5">
                Next <ChevronRight size={15} aria-hidden />
              </Link>
            ) : (
              <span className="inline-flex h-10 items-center gap-1 rounded-full px-4 text-sm font-semibold text-[#A2918B]">
                Next <ChevronRight size={15} aria-hidden />
              </span>
            )}
          </nav>
        )}
      </div>
    </div>
  );
}
