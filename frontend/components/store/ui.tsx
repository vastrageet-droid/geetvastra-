"use client";

import { Plus, Scissors, Search, Share2, SlidersHorizontal, Star, X, Zap } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { checkPincode, submitReview, subscribe, toggleWishlist } from "@/app/actions/store";
import { localWish, onWishChange, toggleLocalWish } from "@/lib/client/wish";
import { useCart } from "@/components/cart";
import { Unroll } from "@/components/reveal";
import { inr } from "@/lib/data";
import { track } from "@/lib/track";
import { variantFor } from "@/lib/sizes";
import { checkMeasures, MeasureForm, SizeChartButton, type Measurements } from "@/components/store/size";

export { ProductArt, Stars, type ArtProduct } from "@gv/shared/ui/product-art";
import { Cloth, ProductArt, Stars, type ArtProduct } from "@gv/shared/ui/product-art";

/* ------------------------------------------------------------------ */
/* Wishlist heart                                                        */
/* ------------------------------------------------------------------ */
export function WishlistButton({ productId, initial, className = "" }: { productId: number; initial: boolean; className?: string }) {
  const [saved, setSaved] = useState(initial);
  const [pending, start] = useTransition();
  const { toast } = useCart();
  // Guests: reflect the on-device wishlist (logged-in users get `initial` from the server).
  useEffect(() => {
    if (initial) return;
    const sync = () => {
      if (localWish().includes(productId)) setSaved(true);
    };
    sync();
    return onWishChange(sync);
  }, [initial, productId]);
  return (
    <button
      aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
      aria-pressed={saved}
      disabled={pending}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        start(async () => {
          const r = await toggleWishlist(productId);
          if (r.login) {
            const now = toggleLocalWish(productId);
            setSaved(now);
            toast(now ? "Saved to your wishlist" : "Removed from wishlist");
            return;
          }
          setSaved(!!r.saved);
          toast(r.saved ? "Saved to your wishlist" : "Removed from wishlist");
        });
      }}
      className={"grid h-10 w-10 place-items-center text-wine transition-opacity hover:opacity-60 " + className}
    >
      <motion.svg key={String(saved)} initial={{ scale: 0.6 }} animate={{ scale: 1 }} width="20" height="20" viewBox="0 0 24 24" aria-hidden>
        <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.8 4.5c2.1 0 3.5 1.1 4.2 2.3.7-1.2 2.1-2.3 4.2-2.3 3.8 0 5.9 3.9 4.4 7.3C19.5 16.4 12 21 12 21z" fill={saved ? "#5A1A2B" : "none"} stroke="#5A1A2B" strokeWidth="1.5" />
      </motion.svg>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Product card                                                          */
/* ------------------------------------------------------------------ */
/** The tile behind a product takes a pale tint of its own cloth. */
const tint = (c: string) => ({ backgroundColor: `color-mix(in oklab, ${c} 17%, #fff)` });

export type CardProduct = ArtProduct & { id: number; line: string; price: number; mrp: number | null; stock: number; rating: number; reviewCount: number; occasion: string; sizes?: string[]; madeToOrder?: boolean };

export function ProductCard({ p, wished, i = 0 }: { p: CardProduct; wished: boolean; i?: number }) {
  const { add } = useCart();
  const [picking, setPicking] = useState(false);
  const off = p.mrp && p.mrp > p.price ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0;
  const mto = !!p.madeToOrder;
  const available = mto || p.stock > 0;
  const sizes = p.sizes ?? [];
  const quick = (variant: string | null) => add({ slug: p.slug, name: p.name, line: p.line + (variant ? ` · ${variant}` : ""), variant, price: p.price, color: p.colors.body, border: p.colors.border, image: p.images[0] ?? null });
  // one note at most, the most useful one
  const note = !available ? "Sold out" : !mto && p.stock <= 3 ? `Only ${p.stock} left` : !mto ? "Ready to ship" : null;
  // hover shows the second photo; with only one, a closer look at the same photo
  const single = p.images.length === 1;
  const second = p.images.length > 0 || p.kind !== "jewellery";
  return (
    <article className="group relative" onMouseLeave={() => setPicking(false)}>
      <div className="relative">
        <Link href={`/product/${p.slug}`} className="block" aria-label={p.name} tabIndex={-1}>
          <Unroll className="relative aspect-[3/4] overflow-hidden bg-mist" delay={(i % 4) * 90}>
            <div className="absolute inset-0" style={tint(p.colors.body)}>
              <ProductArt p={p} sizes="(max-width: 768px) 62vw, 25vw" />
            </div>
            {second && (
              <div style={tint(p.colors.body)} className="absolute inset-0 hidden opacity-0 transition-opacity duration-500 group-hover:opacity-100 md:block">
                <div className={"absolute inset-0 " + (single ? "origin-[50%_32%] scale-[1.5] transition-transform duration-[1.6s] ease-cloth group-hover:scale-[1.75]" : "")}>
                  <ProductArt p={p} index={single ? 0 : 1} sizes={single ? "50vw" : "25vw"} />
                </div>
              </div>
            )}
          </Unroll>
        </Link>
        {note && <span className="pointer-events-none absolute left-0 top-3 bg-white px-2.5 py-1 text-[0.8rem] text-wine">{note}</span>}
        <WishlistButton productId={p.id} initial={wished} className="absolute right-1 top-1" />
        {available &&
          (picking ? (
            <div className="absolute inset-x-0 bottom-0 bg-white/95 px-2 py-2.5" data-testid="quick-sizes">
              <p className="text-center text-[0.8rem] text-soft">Pick a size</p>
              <div className="mt-1 flex flex-wrap justify-center">
                {sizes.map((s) => (
                  <button
                    key={s}
                    onClick={() => {
                      quick("Size " + s);
                      setPicking(false);
                    }}
                    className="min-h-9 min-w-9 px-1.5 text-sm hover:bg-wine hover:text-white"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <button
              onClick={() => (sizes.length ? setPicking(true) : quick(null))}
              aria-label={`Add ${p.name} to cart`}
              className="absolute bottom-0 right-0 grid h-11 w-11 place-items-center bg-white text-wine transition-colors hover:bg-wine hover:text-white md:opacity-0 md:focus-visible:opacity-100 md:group-hover:opacity-100"
            >
              <Plus size={20} strokeWidth={1.5} aria-hidden />
            </button>
          ))}
      </div>
      <div className="mt-3">
        <Link href={`/product/${p.slug}`} className="leading-snug hover:underline hover:underline-offset-4">
          {p.name}
        </Link>
        <p className="line-clamp-1 text-[0.9rem] text-soft">{p.line}</p>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-2.5">
          <span className="font-medium">{inr(p.price)}</span>
          {off > 0 && (
            <>
              <s className="text-[0.9rem] text-soft">{inr(p.mrp!)}</s>
              <span className="text-[0.9rem] text-wine">{off}% off</span>
            </>
          )}
        </p>
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* Search overlay with live suggestions                                 */
/* ------------------------------------------------------------------ */
export function SearchButton() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [items, setItems] = useState<{ slug: string; name: string; price: number; color: string }[]>([]);
  const router = useRouter();
  const inp = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) setTimeout(() => inp.current?.focus(), 50);
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);

  useEffect(() => {
    if (q.trim().length < 2) return setItems([]);
    const ctl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctl.signal })
        .then((r) => r.json())
        .then((d) => setItems(d.items))
        .catch(() => {});
    }, 180);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [q]);

  const go = () => {
    if (!q.trim()) return;
    track("search", { q });
    setOpen(false);
    router.push(`/shop?q=${encodeURIComponent(q.trim())}`);
  };

  return (
    <>
      <button onClick={() => setOpen(true)} aria-label="Search" className="grid h-10 w-10 place-items-center transition-opacity hover:opacity-60">
        <Search size={20} strokeWidth={1.5} aria-hidden />
      </button>
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div className="fixed inset-0 z-[96] bg-ink/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)}>
                <motion.div
                  role="dialog"
                  aria-label="Search"
                  initial={{ clipPath: "inset(0 0 100% 0)" }}
                  animate={{ clipPath: "inset(0 0 0% 0)" }}
                  exit={{ clipPath: "inset(0 0 100% 0)" }}
                  transition={{ duration: 0.4, ease: [0.22, 0.8, 0.24, 1] }}
                  onClick={(e) => e.stopPropagation()}
                  className="max-h-screen overflow-y-auto bg-white px-5 pb-10 pt-6 text-ink md:px-10"
                >
                  <div className="mx-auto max-w-3xl">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        go();
                      }}
                      className="flex items-center gap-3 border-b border-wine"
                    >
                      <Search size={20} strokeWidth={1.5} className="text-wine" aria-hidden />
                      <input ref={inp} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search suits, colours, occasions" className="h-16 min-w-0 flex-1 bg-transparent font-display text-2xl outline-none placeholder:text-soft/70" aria-label="Search products" />
                      <button type="button" onClick={() => setOpen(false)} aria-label="Close search" className="grid h-10 w-10 place-items-center">
                        <X size={20} strokeWidth={1.5} aria-hidden />
                      </button>
                    </form>
                    <ul className="mt-4">
                      {items.map((it) => (
                        <li key={it.slug}>
                          <Link href={`/product/${it.slug}`} onClick={() => setOpen(false)} className="flex items-center gap-4 py-2 hover:text-wine">
                            <span className="relative h-14 w-11 shrink-0 overflow-hidden bg-mist"><Cloth body={it.color} border="#E6CC93" /></span>
                            <span className="flex-1">{it.name}</span>
                            <span className="text-soft">{inr(it.price)}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                    {q.trim().length >= 2 && (
                      <button onClick={go} className="link mt-3 font-medium text-wine">
                        See all results for “{q.trim()}”
                      </button>
                    )}
                    {!q && (
                      <div className="flex flex-wrap gap-x-6 gap-y-2 text-soft">
                        {["Sharara", "Anarkali", "Wedding", "Velvet", "Organza", "Jhumka"].map((t) => (
                          <button key={t} onClick={() => setQ(t)} className="py-1 hover:text-wine hover:underline hover:underline-offset-4">
                            {t}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Page-view tracker                                                     */
/* ------------------------------------------------------------------ */
export function PageTracker({ productSlug }: { productSlug?: string }) {
  const path = usePathname();
  useEffect(() => {
    if (productSlug) track("product_view", { slug: productSlug });
    else track("page_view", { path });
  }, [path, productSlug]);
  return null;
}

/* ------------------------------------------------------------------ */
/* Shop filters (URL-driven)                                             */
/* ------------------------------------------------------------------ */
const WORK_LABEL: Record<string, string> = { checks: "Gota lattice", buti: "Buttis", stripes: "Thread work", plain: "Minimal", temple: "Heavy border", zari: "Zari & dabka" };

export function Filters({ categories, occasions, patterns, fabrics, min, max, base }: { categories: { slug: string; name: string; productCount: number }[]; occasions: string[]; patterns: string[]; fabrics: string[]; min: number; max: number; base: string }) {
  const sp = useSearchParams();
  const router = useRouter();
  const [pending, start] = useTransition();
  const set = (k: string, v?: string | null) => {
    const n = new URLSearchParams(sp.toString());
    if (v) n.set(k, v);
    else n.delete(k);
    n.delete("page");
    start(() => router.push(`${base}?${n.toString()}`, { scroll: false }));
  };
  const [lo, setLo] = useState(sp.get("min") ?? "");
  const [hi, setHi] = useState(sp.get("max") ?? "");
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [openMobile, setOpenMobile] = useState(false);
  const plain = (on: boolean) => "text-left text-[1rem] transition-colors " + (on ? "text-wine underline decoration-1 underline-offset-[6px]" : "text-ink/75 hover:text-wine");
  const chip = (on: boolean) => "border px-2.5 py-1 text-[0.9rem] transition-colors " + (on ? "border-wine bg-wine text-white" : "border-line hover:border-wine");
  // search as you type (debounced), keeps the other filters
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => {
      if ((sp.get("q") ?? "") !== q.trim()) set("q", q.trim().slice(0, 80) || null);
    }, 450);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  const active = [...sp.keys()].filter((k) => !["sort", "page"].includes(k)).length;

  return (
    <div>
    <button type="button" onClick={() => setOpenMobile((v) => !v)} className="mb-4 flex w-full items-center justify-between bg-white px-4 py-2.5 text-sm font-semibold ring-1 ring-line md:hidden" aria-expanded={openMobile} data-testid="filters-toggle">
      <span className="inline-flex items-center gap-2">
        <SlidersHorizontal size={15} aria-hidden /> Filters {active > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-wine px-1 text-xs text-white">{active}</span>}
      </span>
      <span className="text-xs text-soft">{openMobile ? "Hide" : "Show"}</span>
    </button>
    <aside className={"space-y-6 text-sm transition-opacity md:block " + (openMobile ? "block" : "hidden") + (pending ? " opacity-60" : "")} data-testid="filters">
      <div className="relative">
        <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-soft" aria-hidden />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search suits, colours, work…"
          aria-label="Search products"
          data-testid="filter-search"
          className="w-full bg-white py-2.5 pl-9 pr-8 outline-none ring-1 ring-line focus:ring-wine"
        />
        {q && (
          <button type="button" onClick={() => setQ("")} className="absolute right-2 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full hover:bg-mist" aria-label="Clear search">
            <X size={13} aria-hidden />
          </button>
        )}
      </div>
      {base === "/shop" && (
        <div>
          <p className="mb-2.5 font-medium">Category</p>
          <div className="flex flex-col items-start gap-1.5">
            <button className={plain(!sp.get("category"))} onClick={() => set("category", null)}>
              All
            </button>
            {categories.map((c) => (
              <button key={c.slug} className={plain(sp.get("category") === c.slug)} onClick={() => set("category", c.slug)}>
                {c.name} <span className="opacity-50">{c.productCount}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <div>
        <p className="mb-2.5 font-medium">Occasion</p>
        <div className="flex flex-wrap gap-1.5">
          {occasions.map((o) => (
            <button key={o} className={chip(sp.get("occasion") === o)} onClick={() => set("occasion", sp.get("occasion") === o ? null : o)}>
              {o}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-2.5 font-medium">Size</p>
        <div className="flex flex-wrap gap-1.5" data-testid="size-filter">
          {["XS", "S", "M", "L", "XL", "XXL", "3XL", "Custom"].map((o) => (
            <button key={o} className={chip(sp.get("size") === o)} onClick={() => set("size", sp.get("size") === o ? null : o)}>
              {o}
            </button>
          ))}
        </div>
      </div>
      <details open={sp.has("fabric") || undefined} className="border-t border-line pt-4">
        <summary className="mb-2.5 font-medium">Fabric</summary>
        <div className="flex flex-wrap gap-1.5">
          {fabrics.map((o) => (
            <button key={o} className={chip(sp.get("fabric") === o)} onClick={() => set("fabric", sp.get("fabric") === o ? null : o)}>
              {o}
            </button>
          ))}
        </div>
      </details>
      <details open={sp.has("pattern") || undefined} className="border-t border-line pt-4">
        <summary className="mb-2.5 font-medium">Work</summary>
        <div className="flex flex-wrap gap-1.5">
          {patterns.map((o) => (
            <button key={o} className={chip(sp.get("pattern") === o)} onClick={() => set("pattern", sp.get("pattern") === o ? null : o)}>
              {WORK_LABEL[o] ?? o}
            </button>
          ))}
        </div>
      </details>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const n = new URLSearchParams(sp.toString());
          lo ? n.set("min", lo) : n.delete("min");
          hi ? n.set("max", hi) : n.delete("max");
          n.delete("page");
          start(() => router.push(`${base}?${n.toString()}`, { scroll: false }));
        }}
      >
        <p className="mb-2.5 font-medium">Price (₹)</p>
        <div className="flex items-center gap-2">
          <input value={lo} onChange={(e) => setLo(e.target.value.replace(/\D/g, ""))} placeholder={String(min)} className="w-full bg-white px-3 py-2 outline-none ring-1 ring-line focus:ring-wine" aria-label="Minimum price" />
          <span>–</span>
          <input value={hi} onChange={(e) => setHi(e.target.value.replace(/\D/g, ""))} placeholder={String(max)} className="w-full bg-white px-3 py-2 outline-none ring-1 ring-line focus:ring-wine" aria-label="Maximum price" />
        </div>
        <button className="mt-2 w-full bg-mist py-2 text-xs font-semibold hover:bg-line">Apply price</button>
      </form>
      <label className="flex cursor-pointer items-center gap-2">
        <input type="checkbox" checked={sp.get("ready") === "1"} onChange={(e) => set("ready", e.target.checked ? "1" : null)} className="accent-[#5A1A2B]" />
        <Zap size={13} className="fill-wine text-wine" aria-hidden /> Ready to ship only
      </label>
      {[...sp.keys()].some((k) => k !== "sort" && k !== "q") && (
        <button onClick={() => start(() => router.push(base + (sp.get("q") ? `?q=${encodeURIComponent(sp.get("q")!)}` : "")))} className="text-xs font-semibold text-wine hover:underline">
          Clear all filters
        </button>
      )}
    </aside>
    </div>
  );
}

export function SortSelect() {
  const sp = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  return (
    <select
      value={sp.get("sort") ?? "new"}
      onChange={(e) => {
        const n = new URLSearchParams(sp.toString());
        n.set("sort", e.target.value);
        n.delete("page");
        router.push(`${path}?${n.toString()}`, { scroll: false });
      }}
      className="bg-white px-4 py-2 text-sm outline-none ring-1 ring-line"
      aria-label="Sort products"
    >
      <option value="new">Featured</option>
      <option value="popular">Best selling</option>
      <option value="rating">Top rated</option>
      <option value="price-asc">Price: low to high</option>
      <option value="price-desc">Price: high to low</option>
      <option value="discount">Biggest discount</option>
    </select>
  );
}

/* ------------------------------------------------------------------ */
/* Product page: gallery + buy box                                       */
/* ------------------------------------------------------------------ */
export function Gallery({ p }: { p: ArtProduct }) {
  const n = Math.max(1, p.images.length || 3);
  const [i, setI] = useState(0);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  return (
    <div className="flex gap-3 md:sticky md:top-36">
      <div className="flex flex-col gap-2 max-md:hidden">
        {Array.from({ length: n }).map((_, k) => (
          <button key={k} onClick={() => setI(k)} className={"relative h-24 w-[72px] overflow-hidden border transition-colors " + (i === k ? "border-wine" : "border-transparent hover:border-line")} style={tint(p.colors.body)} aria-label={`Image ${k + 1}`} aria-pressed={i === k}>
            <ProductArt p={p} index={k} sizes="72px" />
          </button>
        ))}
      </div>
      <div className="flex-1">
        <div
          className="relative aspect-[3/4] overflow-hidden"
          style={tint(p.colors.body)}
          onMouseMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
          }}
          onMouseLeave={() => setZoom(null)}
        >
          <motion.div
            key={i}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, scale: zoom ? 1.8 : 1 }}
            transition={{ duration: 0.35 }}
            className="absolute inset-0"
            style={{ transformOrigin: zoom ? `${zoom.x}% ${zoom.y}%` : "50% 50%" }}
          >
            <ProductArt p={p} index={i} sizes="(max-width: 768px) 100vw, 50vw" priority />
          </motion.div>
        </div>
        <div className="mt-3 flex justify-center gap-2 md:hidden">
          {Array.from({ length: n }).map((_, k) => (
            <button key={k} onClick={() => setI(k)} className={"relative h-16 w-12 overflow-hidden border " + (i === k ? "border-wine" : "border-transparent")} style={tint(p.colors.body)} aria-label={`Image ${k + 1}`} aria-pressed={i === k}>
              <ProductArt p={p} index={k} sizes="48px" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export type BuyProduct = ArtProduct & { id: number; line: string; price: number; stock: number; sizes: string[]; customSize: boolean; madeToOrder: boolean; dispatchDays: number; sizeStock?: Record<string, number> };

/** Working days from today, skipping Sundays. */
function dispatchDate(days: number) {
  // Count from today's date in India, so the server (UTC) and the browser always agree.
  const d = new Date(new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) + "T00:00:00Z");
  let n = days;
  while (n > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (d.getUTCDay() !== 0) n--;
  }
  return d.toLocaleDateString("en-IN", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
}

export function BuyBox({ p }: { p: BuyProduct }) {
  const { add, setOpen } = useCart();
  // Ready-to-ship stock tracked per size: only those sizes, no custom fitting.
  const perSize = !p.madeToOrder && !!p.sizeStock && Object.keys(p.sizeStock).length > 0;
  const custom = p.customSize && !perSize;
  const sized = p.sizes.length > 0 || custom;
  const [size, setSize] = useState<string | null>(null);
  const [m, setM] = useState<Measurements>({});
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [pin, setPin] = useState("");
  const [eta, setEta] = useState<{ ok: boolean; message: string } | null>(null);
  const [checking, startCheck] = useTransition();
  const router = useRouter();
  useEffect(() => {
    const saved = localStorage.getItem("gv_pin");
    if (saved && /^\d{6}$/.test(saved)) {
      setPin(saved);
      checkPincode(saved).then(setEta).catch(() => {});
    }
  }, []);
  const left = perSize && size && size !== "Custom" ? (p.sizeStock![size] ?? 0) : p.stock;
  const out = !p.madeToOrder && (perSize ? p.stock === 0 || (!!size && left === 0) : p.stock === 0);
  const maxQty = p.madeToOrder ? 10 : Math.min(10, Math.max(1, left));

  /** Builds the cart item, or shows why it can't yet. */
  const build = () => {
    if (sized && !size) return setErr("Please choose a size"), null;
    if (size === "Custom") {
      const e = checkMeasures(m);
      if (e) return setErr(e), null;
    }
    setErr(null);
    const num = Object.fromEntries(Object.entries(m).filter(([, v]) => v));
    const variant = sized ? variantFor(size!, num, note.trim().slice(0, 150) || undefined) : note.trim() ? `Note: ${note.trim().slice(0, 150)}` : null;
    return { slug: p.slug, name: p.name, line: p.line + (variant ? ` · ${variant}` : ""), variant, price: p.price, color: p.colors.body, border: p.colors.border, image: p.images[0] ?? null };
  };

  return (
    <div className="space-y-5">
      {sized && (
        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="eyebrow">Size {size && <span className="normal-case text-ink">· {size}</span>}</p>
            <SizeChartButton />
          </div>
          <div className="flex flex-wrap gap-2" data-testid="size-picker">
            {[...(perSize ? p.sizes.filter((x) => x in p.sizeStock!) : p.sizes), ...(custom ? ["Custom"] : [])].map((v) => {
              const none = perSize && (p.sizeStock![v] ?? 0) === 0;
              return (
              <button
                key={v}
                type="button"
                disabled={none}
                title={none ? "Sold out in this size" : undefined}
                onClick={() => (setSize(v), setQty(1), setErr(null))}
                className={"min-w-12 px-4 py-2 text-sm font-medium ring-1 disabled:cursor-not-allowed disabled:text-soft disabled:line-through " + (size === v ? "bg-wine text-white ring-wine" : "bg-white ring-line hover:ring-wine")}
              >
                {v === "Custom" ? <span className="inline-flex items-center gap-1">Custom <Scissors size={13} aria-hidden /></span> : v}
              </button>
              );
            })}
          </div>
          {custom && size !== "Custom" && <p className="mt-2 text-xs text-soft">Not sure? Pick Custom and enter your measurements. Free of cost.</p>}
        </div>
      )}
      <AnimatePresence>
        {size === "Custom" && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <MeasureForm value={m} onChange={(v) => (setM(v), setErr(null))} />
          </motion.div>
        )}
      </AnimatePresence>
      {p.madeToOrder && (
        <details className="border-y border-line py-3.5 text-sm">
          <summary className="cursor-pointer font-semibold">Want a change? Sleeves, neckline, length…</summary>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, 150))}
            rows={2}
            name="note"
            placeholder="e.g. Full sleeves, deeper back neck, kurta length 44 inches"
            className="mt-2 w-full bg-mist px-3 py-2 text-sm outline-none"
          />
          <p className="text-xs text-soft">{note.length}/150 · Small changes are free. We confirm bigger ones on WhatsApp before stitching.</p>
        </details>
      )}
      <div className="flex items-center gap-3">
        <div className="flex items-center ring-1 ring-line">
          <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="h-11 w-11 text-lg" aria-label="Decrease quantity">−</button>
          <span className="w-6 text-center font-semibold">{qty}</span>
          <button onClick={() => setQty((q) => Math.min(maxQty, q + 1))} className="h-11 w-11 text-lg" aria-label="Increase quantity">+</button>
        </div>
        <p className={"text-xs font-semibold " + (out ? "text-[#B91C1C]" : p.madeToOrder ? "text-soft" : left <= 3 ? "text-wine" : "text-[#15803D]")} data-testid="dispatch">
          {out
            ? "Out of stock"
            : p.madeToOrder
              ? <><Scissors size={13} className="inline-block -mt-0.5" aria-hidden /> Made to order · dispatches by {dispatchDate(p.dispatchDays)}</>
              : left <= 3
                ? <><Zap size={13} className="inline-block -mt-0.5" aria-hidden /> Ready to ship · only {left} left{perSize && size ? ` in ${size}` : ""}</>
                : <><Zap size={13} className="inline-block -mt-0.5" aria-hidden /> Ready to ship · dispatches by {dispatchDate(Math.max(1, p.dispatchDays))}</>}
        </p>
      </div>
      {err && (
        <p className="bg-[#FEF2F2] px-3 py-2 text-sm font-medium text-[#B91C1C]" role="alert" data-testid="buy-error">
          {err}
        </p>
      )}
      <div className="flex gap-3">
        <button
          disabled={out}
          onClick={() => {
            const it = build();
            if (it) add(it, { qty });
          }}
          className="btn-pink flex-1 disabled:opacity-40"
        >
          Add to cart
        </button>
        <button
          disabled={out}
          onClick={() => {
            const it = build();
            if (!it) return;
            add(it, { qty, silent: true });
            setOpen(false);
            router.push("/checkout");
          }}
          className="btn-line flex-1 justify-center disabled:opacity-40"
        >
          Buy now
        </button>
      </div>
      <div>
        <p className="text-sm font-semibold">Check delivery</p>
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            startCheck(async () => {
              const r = await checkPincode(pin, p.madeToOrder ? p.dispatchDays : 0);
              setEta(r);
              if (r.ok) localStorage.setItem("gv_pin", pin);
            });
          }}
        >
          <input value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="Pincode" className="flex-1 bg-mist px-4 py-2 text-sm outline-none" aria-label="Pincode" />
          <button disabled={checking} className="bg-mist px-4 text-sm font-semibold hover:bg-line disabled:opacity-50">
            {checking ? "…" : "Check"}
          </button>
        </form>
        {eta && <p className={"mt-2 text-xs " + (eta.ok ? "text-[#15803D]" : "text-[#B91C1C]")} data-testid="pincode-result">{eta.message}</p>}
      </div>
    </div>
  );
}

export function ShareButton({ title }: { title: string }) {
  const { toast } = useCart();
  return (
    <button
      onClick={async () => {
        const url = location.href;
        if (navigator.share) await navigator.share({ title, url }).catch(() => {});
        else {
          await navigator.clipboard.writeText(url);
          toast("Link copied");
        }
      }}
      className="text-sm font-semibold text-soft hover:text-ink"
    >
      <Share2 size={14} className="inline-block -mt-0.5" aria-hidden /> Share
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Review form                                                           */
/* ------------------------------------------------------------------ */
export function ReviewForm({ productId, loggedIn }: { productId: number; loggedIn: boolean }) {
  const [state, action, pending] = useActionState(submitReview, undefined);
  const [rating, setRating] = useState(5);
  const pathname = usePathname();
  if (!loggedIn)
    return (
      <p className="border border-line p-5 text-sm">
        <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="font-semibold text-wine hover:underline">
          Log in
        </Link>{" "}
        to write a review.
      </p>
    );
  if (state?.ok) return <p className="bg-[#ECFDF5] p-5 text-sm text-[#065F46]">{state.ok}</p>;
  return (
    <form action={action} className="space-y-3 border border-line p-5">
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="rating" value={rating} />
      <p className="font-semibold">Write a review</p>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((i) => (
          <button type="button" key={i} onClick={() => setRating(i)} aria-label={`${i} stars`} className={"text-2xl " + (i <= rating ? "text-wine" : "text-[#E7DDCF]")}>
            <Star size={26} className="fill-current" aria-hidden />
          </button>
        ))}
      </div>
      <input name="title" placeholder="Title" className="input" />
      <textarea name="body" rows={3} placeholder="How did it feel, drape and look?" className="input" />
      {state?.error && <p className="text-sm text-[#B91C1C]">{state.error}</p>}
      <button disabled={pending} className="btn-pink">
        {pending ? "Sending…" : "Submit review"}
      </button>
    </form>
  );
}

export function NewsletterForm() {
  const { toast } = useCart();
  const [pending, start] = useTransition();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = e.currentTarget;
        const phone = String(new FormData(f).get("phone") ?? "");
        start(async () => {
          const r = await subscribe(phone);
          toast(r.message);
          if (r.ok) f.reset();
        });
      }}
      className="mt-4 flex border-b border-white/50"
    >
      <input name="phone" required type="tel" inputMode="numeric" autoComplete="tel" maxLength={16} placeholder="Mobile number" className="h-12 min-w-0 flex-1 bg-transparent text-white outline-none placeholder:text-white/65" aria-label="Mobile number" />
      <button disabled={pending} className="px-2 font-medium text-white hover:underline hover:underline-offset-4">
        Sign up
      </button>
    </form>
  );
}
