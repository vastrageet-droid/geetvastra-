"use client";

import { ArrowRight, Scissors, Search, Share2, SlidersHorizontal, Star, X, Zap } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { checkPincode, submitReview, subscribe, toggleWishlist } from "@/app/actions/store";
import { localWish, onWishChange, toggleLocalWish } from "@/lib/client/wish";
import { GarmentArt, ModelFigure } from "@/components/art";
import { useCart } from "@/components/cart";
import { inr, SKIN, type GarmentKind, type Pattern } from "@/lib/data";
import { track } from "@/lib/track";
import { variantFor } from "@/lib/sizes";
import { checkMeasures, MeasureForm, SizeChartButton, type Measurements } from "@/components/store/size";

export type ArtProduct = { slug: string; name: string; kind: string; pattern: string; colors: { body: string; border: string; accent: string }; images: string[] };

/* ------------------------------------------------------------------ */
/* Product visual: uploaded photo, else generated art                   */
/* ------------------------------------------------------------------ */
export function ProductArt({ p, index = 0, sizes = "300px", priority }: { p: ArtProduct; index?: number; sizes?: string; priority?: boolean }) {
  const img = p.images[index];
  if (img) return <Image src={img} alt={p.name} fill sizes={sizes} priority={priority} unoptimized={img.startsWith("/uploads/")} className="object-cover" />;
  const silk = { ...p.colors, pattern: p.pattern as Pattern };
  const skin = SKIN[p.slug.length % SKIN.length];
  if (p.kind === "jewellery") return <JewelArt color={p.colors.body} stone={p.colors.accent} slug={p.slug} />;
  return (
    <div className="absolute inset-0 flex items-end justify-center pt-4">
      {p.kind !== "dupatta" && index % 3 !== 2 ? (
        <ModelFigure silk={silk} skin={skin} cut={p.kind} flip={index % 2 === 1} className="h-[96%]" />
      ) : (
        <GarmentArt kind={p.kind as GarmentKind} silk={silk} className="mb-[6%] h-[86%]" />
      )}
    </div>
  );
}

function JewelArt({ color, stone, slug }: { color: string; stone: string; slug: string }) {
  const kind = slug.includes("jhumka") ? "jhumka" : slug.includes("bangle") ? "bangle" : slug.includes("belt") ? "belt" : "necklace";
  return (
    <svg viewBox="0 0 200 240" className="absolute inset-0 m-auto h-[70%] w-[70%]" aria-hidden>
      {kind === "necklace" && (
        <>
          <path d="M40 40 C50 150 150 150 160 40" stroke={color} strokeWidth="10" fill="none" />
          {[0, 1, 2, 3, 4, 5, 6].map((i) => {
            const t = i / 6;
            const x = 40 + 120 * t;
            const y = 40 + 4 * 82 * t * (1 - t) + 10;
            return <circle key={i} cx={x} cy={y} r="9" fill={color} stroke={stone} strokeWidth="3" />;
          })}
          <path d="M100 128 l18 30 -18 30 -18 -30z" fill={color} stroke={stone} strokeWidth="4" />
          <circle cx="100" cy="158" r="8" fill={stone} />
        </>
      )}
      {kind === "jhumka" &&
        [65, 135].map((x) => (
          <g key={x}>
            <circle cx={x} cy="50" r="14" fill={color} stroke={stone} strokeWidth="4" />
            <path d={`M${x - 30} 130 Q${x} 60 ${x + 30} 130z`} fill={color} />
            {[-24, -12, 0, 12, 24].map((d) => (
              <circle key={d} cx={x + d} cy="138" r="4" fill="#F5F0E6" />
            ))}
          </g>
        ))}
      {kind === "bangle" &&
        [0, 1].map((i) => <ellipse key={i} cx={85 + i * 30} cy={120} rx="55" ry="55" stroke={color} strokeWidth="14" fill="none" strokeDasharray={i ? "6 3" : undefined} />)}
      {kind === "belt" && (
        <>
          <path d="M10 120 Q100 90 190 120" stroke={color} strokeWidth="22" fill="none" />
          <circle cx="100" cy="106" r="30" fill={color} stroke={stone} strokeWidth="5" />
          <circle cx="100" cy="106" r="12" fill={stone} />
        </>
      )}
    </svg>
  );
}

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex" aria-label={`${value.toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 20 20" aria-hidden>
          <defs>
            <linearGradient id={`st${i}${Math.round(value * 10)}`}>
              <stop offset={`${Math.max(0, Math.min(1, value - i + 1)) * 100}%`} stopColor="#C49A55" />
              <stop offset="0" stopColor="#E7DDCF" />
            </linearGradient>
          </defs>
          <path d="M10 1.5l2.6 5.6 6.1.6-4.6 4.1 1.3 6-5.4-3.1-5.4 3.1 1.3-6L1.3 7.7l6.1-.6z" fill={`url(#st${i}${Math.round(value * 10)})`} />
        </svg>
      ))}
    </span>
  );
}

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
      className={"grid h-9 w-9 place-items-center rounded-full bg-white/90 shadow backdrop-blur transition-transform hover:scale-110 " + className}
    >
      <motion.svg key={String(saved)} initial={{ scale: 0.6 }} animate={{ scale: 1 }} width="18" height="18" viewBox="0 0 24 24" aria-hidden>
        <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.8 4.5c2.1 0 3.5 1.1 4.2 2.3.7-1.2 2.1-2.3 4.2-2.3 3.8 0 5.9 3.9 4.4 7.3C19.5 16.4 12 21 12 21z" fill={saved ? "#5A1A2B" : "none"} stroke={saved ? "#5A1A2B" : "#2B1018"} strokeWidth="1.8" />
      </motion.svg>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Product card                                                          */
/* ------------------------------------------------------------------ */
export type CardProduct = ArtProduct & { id: number; line: string; price: number; mrp: number | null; stock: number; rating: number; reviewCount: number; occasion: string; sizes?: string[]; madeToOrder?: boolean };

export function ProductCard({ p, wished, i = 0 }: { p: CardProduct; wished: boolean; i?: number }) {
  const { add } = useCart();
  const [picking, setPicking] = useState(false);
  const off = p.mrp && p.mrp > p.price ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0;
  const mto = !!p.madeToOrder;
  const available = mto || p.stock > 0;
  const sizes = p.sizes ?? [];
  const quick = (variant: string | null) => add({ slug: p.slug, name: p.name, line: p.line + (variant ? ` · ${variant}` : ""), variant, price: p.price, color: p.colors.body, border: p.colors.border, image: p.images[0] ?? null });
  return (
    <motion.article initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: (i % 4) * 0.05 }} className="group">
      <Link href={`/product/${p.slug}`} className="relative block aspect-[3/4] overflow-hidden rounded-[22px] bg-gradient-to-b from-white to-[#F1ECE6]">
        <div className="absolute inset-0 transition-transform duration-700 group-hover:scale-105">
          <ProductArt p={p} sizes="(max-width: 768px) 50vw, 25vw" />
        </div>
        <div className="absolute left-3 top-3 flex flex-col gap-1">
          {off > 0 && <span className="rounded-full bg-[#5A1A2B] px-2.5 py-1 text-[10px] font-bold text-white">{off}% off</span>}
          {!available && <span className="rounded-full bg-black/70 px-2.5 py-1 text-[10px] font-bold text-white">Sold out</span>}
          {!mto && p.stock > 0 && <span className="rounded-full bg-[#ECFDF5] px-2.5 py-1 text-[10px] font-bold text-[#065F46]"><Zap size={10} className="inline-block -mt-0.5 fill-current" aria-hidden /> Ready to ship</span>}
          {!mto && p.stock > 0 && p.stock <= 3 && <span className="rounded-full bg-[#D4B06A] px-2.5 py-1 text-[10px] font-bold text-[#5A1A2B]">Only {p.stock} left</span>}
        </div>
        <WishlistButton productId={p.id} initial={wished} className="absolute right-3 top-3" />
        {available && picking && sizes.length > 0 ? (
          <div className="absolute inset-x-3 bottom-3 rounded-2xl bg-white/95 p-2 shadow-lg backdrop-blur" onClick={(e) => e.preventDefault()} data-testid="quick-sizes">
            <p className="mb-1.5 text-center text-[10px] font-bold uppercase tracking-wider text-[#6E5C57]">Pick a size</p>
            <div className="flex flex-wrap justify-center gap-1">
              {sizes.map((s) => (
                <button
                  key={s}
                  onClick={(e) => {
                    e.preventDefault();
                    quick("Size " + s);
                    setPicking(false);
                  }}
                  className="min-w-9 rounded-full bg-[#FAF6EF] px-2 py-1 text-[11px] font-semibold hover:bg-[#2A0B14] hover:text-white"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          available && (
            <button
              onClick={(e) => {
                e.preventDefault();
                if (sizes.length) setPicking(true);
                else quick(null);
              }}
              className="absolute inset-x-3 bottom-3 translate-y-14 rounded-full bg-[#2A0B14] py-2.5 text-xs font-semibold text-white opacity-0 transition-all group-hover:translate-y-0 group-hover:opacity-100 max-md:translate-y-0 max-md:opacity-100"
            >
              {sizes.length ? "Quick add" : "Add to cart"}
            </button>
          )
        )}
      </Link>
      <div className="mt-3 px-1">
        <Link href={`/product/${p.slug}`} className="font-semibold leading-tight hover:text-[#5A1A2B]">
          {p.name}
        </Link>
        <p className="line-clamp-1 text-xs text-[#A2918B]">{p.line}</p>
        <div className="mt-1.5 flex items-center gap-2">
          <span className="font-bold">{inr(p.price)}</span>
          {off > 0 && <span className="text-xs text-[#A2918B] line-through">{inr(p.mrp!)}</span>}
          {p.reviewCount > 0 && (
            <span className="ml-auto flex items-center gap-1 text-xs text-[#6E5C57]">
              <Stars value={p.rating} size={12} /> {p.reviewCount}
            </span>
          )}
        </div>
      </div>
    </motion.article>
  );
}

/* ------------------------------------------------------------------ */
/* Search overlay with live suggestions                                 */
/* ------------------------------------------------------------------ */
export function SearchButton({ dark = true }: { dark?: boolean }) {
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
      <button onClick={() => setOpen(true)} aria-label="Search" className={"grid h-9 w-9 place-items-center rounded-full " + (dark ? "bg-white/10 text-white hover:bg-white/20" : "bg-black/5 hover:bg-black/10")}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" />
        </svg>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-[96] bg-black/50 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)}>
            <motion.div initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -30, opacity: 0 }} onClick={(e) => e.stopPropagation()} className="mx-auto mt-24 w-[min(640px,92vw)] rounded-3xl bg-white p-4 shadow-2xl">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  go();
                }}
                className="flex items-center gap-3 rounded-2xl bg-[#FAF6EF] px-4"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#A2918B" strokeWidth="2.2" aria-hidden>
                  <circle cx="11" cy="11" r="7" />
                  <path d="M20 20l-3.5-3.5" />
                </svg>
                <input ref={inp} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search suits, colours, occasions…" className="h-14 flex-1 bg-transparent text-lg outline-none" aria-label="Search products" />
                <kbd className="rounded bg-white px-2 py-0.5 text-[10px] text-[#A2918B]">ESC</kbd>
              </form>
              <ul className="mt-2">
                {items.map((it) => (
                  <li key={it.slug}>
                    <Link href={`/product/${it.slug}`} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-[#F5ECE8]">
                      <span className="h-10 w-8 rounded-md" style={{ background: it.color }} />
                      <span className="flex-1 font-medium">{it.name}</span>
                      <span className="text-sm text-[#6E5C57]">{inr(it.price)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              {q.trim().length >= 2 && (
                <button onClick={go} className="mt-1 w-full rounded-xl px-3 py-2 text-left text-sm font-semibold text-[#5A1A2B] hover:bg-[#F5ECE8]">
                  See all results for “{q.trim()}” <ArrowRight size={13} className="inline-block -mt-0.5" aria-hidden />
                </button>
              )}
              {!q && (
                <div className="flex flex-wrap gap-2 px-1 pt-2">
                  {["Sharara", "Wedding", "Red", "Gota", "Anarkali", "Jhumka"].map((t) => (
                    <button key={t} onClick={() => setQ(t)} className="rounded-full bg-[#FAF6EF] px-3 py-1.5 text-xs font-medium hover:bg-black/10">
                      {t}
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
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
  const chip = (on: boolean) => "rounded-full px-3 py-1.5 text-xs font-medium transition-colors " + (on ? "bg-[#2B1018] text-white" : "bg-white hover:bg-black/5");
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
    <button type="button" onClick={() => setOpenMobile((v) => !v)} className="mb-4 flex w-full items-center justify-between rounded-full bg-white px-4 py-2.5 text-sm font-semibold ring-1 ring-black/10 md:hidden" aria-expanded={openMobile} data-testid="filters-toggle">
      <span className="inline-flex items-center gap-2">
        <SlidersHorizontal size={15} aria-hidden /> Filters {active > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[#5A1A2B] px-1 text-[11px] text-white">{active}</span>}
      </span>
      <span className="text-xs text-[#6E5C57]">{openMobile ? "Hide" : "Show"}</span>
    </button>
    <aside className={"space-y-6 text-sm transition-opacity md:block " + (openMobile ? "block" : "hidden") + (pending ? " opacity-60" : "")} data-testid="filters">
      <div className="relative">
        <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#A2918B]" aria-hidden />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search suits, colours, work…"
          aria-label="Search products"
          data-testid="filter-search"
          className="w-full rounded-full bg-white py-2.5 pl-9 pr-8 outline-none ring-1 ring-black/10 focus:ring-[#5A1A2B]"
        />
        {q && (
          <button type="button" onClick={() => setQ("")} className="absolute right-2 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full hover:bg-black/5" aria-label="Clear search">
            <X size={13} aria-hidden />
          </button>
        )}
      </div>
      {base === "/shop" && (
        <div>
          <p className="eyebrow mb-2">Category</p>
          <div className="flex flex-wrap gap-1.5">
            <button className={chip(!sp.get("category"))} onClick={() => set("category", null)}>
              All
            </button>
            {categories.map((c) => (
              <button key={c.slug} className={chip(sp.get("category") === c.slug)} onClick={() => set("category", c.slug)}>
                {c.name} <span className="opacity-50">{c.productCount}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <div>
        <p className="eyebrow mb-2">Occasion</p>
        <div className="flex flex-wrap gap-1.5">
          {occasions.map((o) => (
            <button key={o} className={chip(sp.get("occasion") === o)} onClick={() => set("occasion", sp.get("occasion") === o ? null : o)}>
              {o}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="eyebrow mb-2">Size</p>
        <div className="flex flex-wrap gap-1.5" data-testid="size-filter">
          {["XS", "S", "M", "L", "XL", "XXL", "3XL", "Custom"].map((o) => (
            <button key={o} className={chip(sp.get("size") === o)} onClick={() => set("size", sp.get("size") === o ? null : o)}>
              {o}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="eyebrow mb-2">Fabric</p>
        <div className="flex flex-wrap gap-1.5">
          {fabrics.map((o) => (
            <button key={o} className={chip(sp.get("fabric") === o)} onClick={() => set("fabric", sp.get("fabric") === o ? null : o)}>
              {o}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="eyebrow mb-2">Work</p>
        <div className="flex flex-wrap gap-1.5">
          {patterns.map((o) => (
            <button key={o} className={chip(sp.get("pattern") === o)} onClick={() => set("pattern", sp.get("pattern") === o ? null : o)}>
              {WORK_LABEL[o] ?? o}
            </button>
          ))}
        </div>
      </div>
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
        <p className="eyebrow mb-2">Price (₹)</p>
        <div className="flex items-center gap-2">
          <input value={lo} onChange={(e) => setLo(e.target.value.replace(/\D/g, ""))} placeholder={String(min)} className="w-full rounded-xl bg-white px-3 py-2 outline-none ring-1 ring-black/10 focus:ring-[#5A1A2B]" aria-label="Minimum price" />
          <span>–</span>
          <input value={hi} onChange={(e) => setHi(e.target.value.replace(/\D/g, ""))} placeholder={String(max)} className="w-full rounded-xl bg-white px-3 py-2 outline-none ring-1 ring-black/10 focus:ring-[#5A1A2B]" aria-label="Maximum price" />
        </div>
        <button className="mt-2 w-full rounded-full bg-black/5 py-2 text-xs font-semibold hover:bg-black/10">Apply price</button>
      </form>
      <label className="flex cursor-pointer items-center gap-2">
        <input type="checkbox" checked={sp.get("ready") === "1"} onChange={(e) => set("ready", e.target.checked ? "1" : null)} className="accent-[#5A1A2B]" />
        <Zap size={13} className="fill-[#D4B06A] text-[#B45309]" aria-hidden /> Ready to ship only
      </label>
      {[...sp.keys()].some((k) => k !== "sort" && k !== "q") && (
        <button onClick={() => start(() => router.push(base + (sp.get("q") ? `?q=${encodeURIComponent(sp.get("q")!)}` : "")))} className="text-xs font-semibold text-[#5A1A2B] hover:underline">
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
      className="rounded-full bg-white px-4 py-2 text-sm outline-none ring-1 ring-black/10"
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
    <div className="flex gap-3 md:sticky md:top-24">
      <div className="flex flex-col gap-2">
        {Array.from({ length: n }).map((_, k) => (
          <button key={k} onClick={() => setI(k)} className={"relative h-20 w-16 overflow-hidden rounded-xl bg-white ring-2 " + (i === k ? "ring-[#5A1A2B]" : "ring-transparent")} aria-label={`Image ${k + 1}`}>
            <ProductArt p={p} index={k} sizes="64px" />
          </button>
        ))}
      </div>
      <div
        className="relative aspect-[3/4] flex-1 overflow-hidden rounded-[28px] bg-gradient-to-b from-white to-[#F1ECE6]"
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
        }}
        onMouseLeave={() => setZoom(null)}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={i}
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: zoom ? 1.8 : 1 }}
            exit={{ opacity: 0 }}
            transition={{ scale: { duration: 0.3 } }}
            className="absolute inset-0"
            style={{ transformOrigin: zoom ? `${zoom.x}% ${zoom.y}%` : "50% 50%" }}
          >
            <ProductArt p={p} index={i} sizes="(max-width: 768px) 100vw, 50vw" priority />
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

export type BuyProduct = ArtProduct & { id: number; line: string; price: number; stock: number; sizes: string[]; customSize: boolean; madeToOrder: boolean; dispatchDays: number; sizeStock?: Record<string, number> };

/** Working days from today, skipping Sundays. */
function dispatchDate(days: number) {
  const d = new Date();
  let n = days;
  while (n > 0) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0) n--;
  }
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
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
            <p className="eyebrow">Size {size && <span className="normal-case tracking-normal text-[#2B1018]">· {size}</span>}</p>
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
                className={"min-w-12 rounded-full px-4 py-2 text-sm font-medium ring-1 disabled:cursor-not-allowed disabled:text-[#A2918B] disabled:line-through " + (size === v ? "bg-[#2B1018] text-white ring-[#2B1018]" : "bg-white ring-black/10 hover:ring-black/30")}
              >
                {v === "Custom" ? <span className="inline-flex items-center gap-1">Custom <Scissors size={13} aria-hidden /></span> : v}
              </button>
              );
            })}
          </div>
          {custom && size !== "Custom" && <p className="mt-2 text-xs text-[#6E5C57]">Not sure? Pick Custom and enter your measurements. Free of cost.</p>}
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
        <details className="rounded-2xl bg-white px-4 py-3 text-sm ring-1 ring-black/5">
          <summary className="cursor-pointer font-semibold">Want a change? Sleeves, neckline, length…</summary>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, 150))}
            rows={2}
            name="note"
            placeholder="e.g. Full sleeves, deeper back neck, kurta length 44 inches"
            className="mt-2 w-full rounded-xl bg-[#FAF6EF] px-3 py-2 text-sm outline-none"
          />
          <p className="text-[11px] text-[#A2918B]">{note.length}/150 · Small changes are free. We confirm bigger ones on WhatsApp before stitching.</p>
        </details>
      )}
      <div className="flex items-center gap-3">
        <div className="flex items-center rounded-full bg-white ring-1 ring-black/10">
          <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="h-11 w-11 text-lg" aria-label="Decrease quantity">−</button>
          <span className="w-6 text-center font-semibold">{qty}</span>
          <button onClick={() => setQty((q) => Math.min(maxQty, q + 1))} className="h-11 w-11 text-lg" aria-label="Increase quantity">+</button>
        </div>
        <p className={"text-xs font-semibold " + (out ? "text-[#B91C1C]" : p.madeToOrder ? "text-[#6E5C57]" : left <= 3 ? "text-[#B45309]" : "text-[#15803D]")} data-testid="dispatch">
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
        <p className="rounded-xl bg-[#FEF2F2] px-3 py-2 text-sm font-medium text-[#B91C1C]" role="alert" data-testid="buy-error">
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
          className="flex-1 rounded-full bg-[#2A0B14] py-3.5 text-sm font-semibold text-white hover:bg-black disabled:opacity-40"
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
          className="btn-pink flex-1 justify-center disabled:opacity-40"
        >
          Buy now <span className="knob"><ArrowRight size={15} strokeWidth={2.5} /></span>
        </button>
      </div>
      <div className="rounded-2xl bg-white p-4 ring-1 ring-black/5">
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
          <input value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="Pincode" className="flex-1 rounded-full bg-[#FAF6EF] px-4 py-2 text-sm outline-none" aria-label="Pincode" />
          <button disabled={checking} className="rounded-full bg-black/5 px-4 text-sm font-semibold hover:bg-black/10 disabled:opacity-50">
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
      className="text-sm font-semibold text-[#6E5C57] hover:text-[#2B1018]"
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
      <p className="rounded-2xl bg-white p-5 text-sm">
        <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="font-semibold text-[#5A1A2B] hover:underline">
          Log in
        </Link>{" "}
        to write a review.
      </p>
    );
  if (state?.ok) return <p className="rounded-2xl bg-[#ECFDF5] p-5 text-sm text-[#065F46]">{state.ok}</p>;
  return (
    <form action={action} className="space-y-3 rounded-2xl bg-white p-5">
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="rating" value={rating} />
      <p className="font-semibold">Write a review</p>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((i) => (
          <button type="button" key={i} onClick={() => setRating(i)} aria-label={`${i} stars`} className={"text-2xl " + (i <= rating ? "text-[#C49A55]" : "text-[#E7DDCF]")}>
            <Star size={26} className="fill-current" aria-hidden />
          </button>
        ))}
      </div>
      <input name="title" placeholder="Title" className="input" />
      <textarea name="body" rows={3} placeholder="How did it feel, drape and look?" className="input" />
      {state?.error && <p className="text-sm text-[#B91C1C]">{state.error}</p>}
      <button disabled={pending} className="btn-pink">
        {pending ? "Sending…" : "Submit review"} <span className="knob"><ArrowRight size={15} strokeWidth={2.5} /></span>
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
        const email = String(new FormData(f).get("email") ?? "");
        start(async () => {
          const r = await subscribe(email);
          toast(r.message);
          if (r.ok) f.reset();
        });
      }}
      className="mt-4 flex rounded-full bg-white/15 p-1 ring-1 ring-white/25"
    >
      <input name="email" required type="email" placeholder="you@email.com" className="min-w-0 flex-1 bg-transparent px-4 text-sm text-white placeholder:text-white/60 focus:outline-none" aria-label="Email" />
      <button disabled={pending} className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-[#4A1422]">
        Join
      </button>
    </form>
  );
}
