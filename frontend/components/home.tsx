"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Photo as Image } from "@gv/shared/ui/photo";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Unroll } from "@/components/reveal";
import { Wall } from "@/components/wall";
import { Cloth, ProductArt } from "@gv/shared/ui/product-art";
import { JournalCover } from "@/components/store/journal-cover";
import { ProductCard, Stars } from "@/components/store/ui";
import { inr } from "@/lib/data";
import type { HCard, Heading, HLink, HomeData } from "@/lib/home-types";

const local = (u: string) => u.startsWith("/uploads/");
const title = (h: Heading) => [h.pre, h.word].filter(Boolean).join(" ");

function Head({ h, className = "", children }: { h: Heading; className?: string; children?: React.ReactNode }) {
  return (
    <div className={"flex flex-wrap items-end justify-between gap-x-10 gap-y-4 px-5 md:px-10 " + className}>
      <div className="max-w-xl">
        <h2 className="text-[2.4rem] md:text-[3.5rem]">{title(h)}</h2>
        {h.sub && <p className="mt-2 text-soft">{h.sub}</p>}
      </div>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shop by style: suits standing side by side; the one you point at      */
/* steps forward                                                         */
/* ------------------------------------------------------------------ */
export function Styles({ data }: { data: HomeData["styles"] }) {
  const [at, setAt] = useState(0);
  return (
    <section data-testid="styles">
      <Head h={data} />
      <ul className="mt-8 grid grid-cols-2 md:flex md:h-[78vh] md:max-h-[760px] md:min-h-[520px]">
        {data.items.map((c, i) => (
          <li key={c.slug} data-open={i === at} className="style-strip relative aspect-[3/4] min-w-0 overflow-hidden bg-mist md:aspect-auto" onMouseEnter={() => setAt(i)}>
            <Link href={`/category/${c.slug}`} onFocus={() => setAt(i)} className="absolute inset-0 block text-white outline-offset-[-6px]">
              {c.image ? <Image src={c.image} alt="" fill sizes="(max-width: 768px) 50vw, 40vw" unoptimized={local(c.image)} className="object-cover" /> : <ProductArt p={c.product} sizes="(max-width: 768px) 50vw, 40vw" />}
              <span className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/75 to-transparent" />
              <span className="style-name absolute bottom-4 left-4 font-display text-[1.25rem] leading-tight md:bottom-7 md:left-6 md:whitespace-nowrap md:text-[1.7rem]">{c.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Product carousel                                                     */
/* ------------------------------------------------------------------ */
export function Carousel({ data, items, wished }: { data: Heading; items: HCard[]; wished: number[] }) {
  const row = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  const measure = () => {
    const el = row.current!;
    setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
  };
  useEffect(measure, []);
  const go = (d: number) => row.current!.scrollBy({ left: d * row.current!.clientWidth, behavior: "smooth" });
  const arrow = "grid h-11 w-11 place-items-center rounded-full border border-line transition-colors hover:border-wine disabled:opacity-35 disabled:hover:border-line";
  return (
    <section>
      <Head h={data}>
        {!(edge.start && edge.end) && (
          <div className="hidden gap-2 md:flex">
            <button type="button" className={arrow} disabled={edge.start} onClick={() => go(-1)} aria-label={`Previous in ${title(data)}`}>
              <ChevronLeft size={18} aria-hidden />
            </button>
            <button type="button" className={arrow} disabled={edge.end} onClick={() => go(1)} aria-label={`More in ${title(data)}`}>
              <ChevronRight size={18} aria-hidden />
            </button>
          </div>
        )}
      </Head>
      <ul ref={row} onScroll={measure} className="no-scrollbar mt-8 flex snap-x gap-3 overflow-x-auto scroll-pl-5 px-5 md:mx-10 md:gap-5 md:scroll-pl-0 md:px-0">
        {items.map((p, i) => (
          <li key={p.key} className="w-[62vw] shrink-0 snap-start sm:w-[38vw] md:w-[calc((100%-2.5rem)/3)] lg:w-[calc((100%-3.75rem)/4)]">
            <ProductCard p={p} wished={wished.includes(p.id)} i={i} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* The colour rail: suits hang gathered; the one you touch spreads open */
/* ------------------------------------------------------------------ */
export function ColourRail({ data }: { data: HomeData["rack"] }) {
  const items = data.items.slice(0, 14);
  const [at, setAt] = useState(Math.min(4, items.length - 1));
  const p = items[at];
  return (
    <section>
      <Head h={data} />
      <div className="no-scrollbar mt-10 overflow-x-auto overflow-y-hidden px-5 md:px-10">
        <div className="min-w-max border-t-2 border-wine md:min-w-0" role="group" aria-label="Suits on the rail">
          <div className="flex h-[52vh] min-h-[340px] max-h-[560px] gap-1 md:gap-1.5">
            {items.map((x, i) => (
              <button
                key={x.key}
                type="button"
                data-open={i === at}
                aria-pressed={i === at}
                aria-label={x.name}
                onMouseEnter={() => setAt(i)}
                onFocus={() => setAt(i)}
                onClick={() => setAt(i)}
                className="rail-item relative h-full min-w-0"
              >
                {x.images[0] ? (
                  <Image src={x.images[0]} alt="" fill sizes="400px" unoptimized={local(x.images[0])} className="object-cover" />
                ) : (
                  <Cloth body={x.colors.body} border={x.colors.border} accent={x.colors.accent} pattern={x.pattern} kind={x.kind} fill />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap items-baseline gap-x-8 gap-y-2 px-5 md:px-10" aria-live="polite">
        <p className="font-display text-2xl">{p.name}</p>
        <p className="text-soft">{p.line}</p>
        <p className="font-medium">{inr(p.price)}</p>
        <Link href={`/product/${p.slug}`} className="link font-medium text-wine md:ml-auto">
          See this suit
        </Link>
      </div>
    </section>
  );
}

const Buy = ({ p }: { p?: HLink }) =>
  p ? (
    <Link href={`/product/${p.slug}`} className="link mt-2 inline-block font-medium text-wine">
      {p.name}, {inr(p.price)}
    </Link>
  ) : null;

/* ------------------------------------------------------------------ */
/* Fabrics: names in large type. The chosen one wipes its photo in and   */
/* dyes the whole section in the colour of that suit.                    */
/* ------------------------------------------------------------------ */
export function Fabrics({ data }: { data: HomeData["fabrics"] }) {
  const [{ at, was }, set] = useState({ at: 0, was: 0 });
  const go = (i: number) => set((s) => (s.at === i ? s : { at: i, was: s.at }));
  const now = data.items[at];
  return (
    <section data-testid="fabrics" className="text-white transition-colors duration-700 ease-cloth" style={{ backgroundColor: `color-mix(in oklab, ${now.product.colors.body} 48%, #12080a)` }}>
      <div className="grid md:min-h-[86vh] md:grid-cols-[1fr_44vw]">
        <div className="order-2 flex flex-col justify-center px-5 pb-12 pt-8 md:order-1 md:px-10 md:py-10">
          <h2 className="text-[1.35rem] md:text-[1.6rem]">{title(data)}</h2>
          {data.sub && <p className="mt-1 max-w-md text-white/85">{data.sub}</p>}
          <ul className="mt-5 md:mt-8">
            {data.items.map((f, i) => (
              <li key={f.key}>
                <button
                  type="button"
                  aria-pressed={i === at}
                  onMouseEnter={() => go(i)}
                  onFocus={() => go(i)}
                  onClick={() => go(i)}
                  className={"block py-1 text-left font-display text-[2.5rem] leading-[1.08] transition-[opacity,translate] duration-500 ease-cloth md:text-[min(4.8vw,7.6vh)] " + (i === at ? "translate-x-3 md:translate-x-6" : "opacity-60 hover:opacity-100")}
                >
                  {f.name}
                </button>
              </li>
            ))}
          </ul>
          {/* tall enough for the longest text, so nothing jumps as the fabric changes */}
          <div aria-live="polite" className="mt-6 min-h-[7.5rem] max-w-md md:mt-7">
            <p className="text-white/90">{now.text}</p>
            <Link href={now.href} className="mt-4 inline-block border-b border-white/70 pb-0.5 font-medium hover:border-white">
              Shop {now.name}
            </Link>
          </div>
        </div>
        <Link href={`/product/${now.product.slug}`} aria-label={`${now.product.name}, ${inr(now.product.price)}`} className="relative order-1 block aspect-[4/5] overflow-hidden md:order-2 md:aspect-auto">
          {data.items.map((f, i) => (
            <span
              key={f.key}
              aria-hidden
              className="absolute inset-0 ease-cloth"
              style={{ zIndex: i === at ? 2 : i === was ? 1 : 0, clipPath: i === at || i === was ? "inset(0)" : "inset(100% 0 0 0)", transition: i === at ? "clip-path 0.8s" : "none" }}
            >
              <ProductArt p={f.product} sizes="(max-width: 767px) 100vw, 44vw" />
            </span>
          ))}
          <span className="absolute inset-x-0 bottom-0 z-[3] bg-gradient-to-t from-black/70 to-transparent px-5 pb-5 pt-16">
            {now.product.name}, {inr(now.product.price)}
          </span>
        </Link>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Shop by occasion: a wall of photos, wide and narrow in turn           */
/* ------------------------------------------------------------------ */
export function Occasions({ data }: { data: HomeData["occasions"] }) {
  return (
    <section data-testid="occasions">
      <Head h={data} />
      <ul className="mt-8 grid gap-3 px-5 md:grid-cols-12 md:gap-5 md:px-10">
        {data.items.map((o, i) => (
          <li key={o.name} className={i % 4 === 0 || i % 4 === 3 ? "md:col-span-7" : "md:col-span-5"}>
            <Link href={`/shop?occasion=${encodeURIComponent(o.name)}`} className="group relative block aspect-[4/3] overflow-hidden bg-mist text-white md:aspect-auto md:h-[62vh] md:max-h-[600px]">
              <Unroll className="absolute inset-0" delay={(i % 2) * 120}>
                <span className="absolute inset-0 block transition-transform duration-[1.4s] ease-cloth group-hover:scale-[1.04]">
                  {o.image ? <Image src={o.image} alt="" fill sizes="(max-width: 768px) 100vw, 58vw" unoptimized={local(o.image)} className="object-cover object-[50%_12%]" /> : <ProductArt p={o.product} sizes="50vw" />}
                </span>
                <span className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/70 to-transparent" />
                <span className="absolute bottom-5 left-5 font-display text-[2.2rem] leading-none md:bottom-8 md:left-8 md:text-[3.6rem]">{o.name}</span>
              </Unroll>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Made to measure, written on the cloth itself                         */
/* ------------------------------------------------------------------ */
export function Steps({ data }: { data: HomeData["spotlight"] }) {
  return (
    <section className="relative overflow-hidden bg-wine-deep text-white">
      {data.image && <Image src={data.image} alt="" fill sizes="100vw" unoptimized={local(data.image)} className="object-cover opacity-40" />}
      <div className="relative bg-wine-deep/55 px-5 py-20 md:px-10 md:py-32">
        <h2 className="max-w-3xl text-[2.4rem] md:text-[4.25rem]">{title(data)}</h2>
        {data.sub && <p className="mt-3 max-w-xl text-white/85">{data.sub}</p>}
        <ol className="mt-12 grid gap-10 md:mt-20 md:auto-cols-fr md:grid-flow-col md:gap-12">
          {data.items.map((s, i) => (
            <li key={s.key}>
              <p className="font-display text-[1.6rem] leading-tight">
                {i + 1}. {s.title}
              </p>
              <p className="mt-3 max-w-sm text-white/85">{s.text}</p>
            </li>
          ))}
        </ol>
        <Link href="/policies/size-guide" className="link mt-12 inline-block font-medium">
          Read the size guide
        </Link>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Reviews, people, press                                               */
/* ------------------------------------------------------------------ */
export function Reviews({ data }: { data: HomeData["testimonials"] }) {
  return (
    <section>
      <Head h={data} />
      <ul className="no-scrollbar mt-8 flex snap-x gap-10 overflow-x-auto scroll-pl-5 px-5 md:gap-16 md:scroll-pl-10 md:px-10">
        {data.items.map((q) => (
          <li key={q.key} className="w-[78vw] shrink-0 snap-start sm:w-[46vw] lg:w-[30vw]">
            <Stars value={q.rating} />
            <blockquote className="mt-4 font-display text-[1.45rem] leading-snug md:text-[1.7rem]">{q.quote}</blockquote>
            <p className="mt-4 text-soft">
              {q.name}
              {q.city && `, ${q.city}`}
            </p>
            {q.product && (
              <Link href={`/product/${q.product.slug}`} className="text-soft underline underline-offset-4 hover:text-wine">
                {q.product.name}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function People({ data, items }: { data: Heading; items: { key: string; name: string; image: string; note: string; product?: HLink }[] }) {
  return (
    <section>
      <Head h={data} />
      <ul className="no-scrollbar mt-8 flex snap-x gap-3 overflow-x-auto scroll-pl-5 px-5 md:gap-5 md:scroll-pl-10 md:px-10">
        {items.map((x, i) => (
          <li key={x.key} className="w-[66vw] shrink-0 snap-start sm:w-[40vw] lg:w-[23vw]">
            <Unroll className="relative aspect-[4/5] overflow-hidden bg-mist" delay={(i % 4) * 90}>
              <Image src={x.image} alt={x.name} fill sizes="(max-width: 768px) 66vw, 25vw" unoptimized={local(x.image)} className="object-cover" />
            </Unroll>
            <p className="mt-3 font-medium">{x.name}</p>
            {x.note && <p className="text-[0.95rem] text-soft">{x.note}</p>}
            <Buy p={x.product} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Press({ data }: { data: HomeData["press"] }) {
  return (
    <section>
      <Head h={data} />
      <ul className="mt-8 grid gap-10 px-5 sm:grid-cols-2 md:px-10 lg:grid-cols-4">
        {data.items.map((x) => {
          const body = (
            <>
              {x.logo ? <Image src={x.logo} alt={x.name} width={220} height={60} unoptimized={local(x.logo)} className="h-9 w-auto object-contain" /> : <span className="font-display text-xl">{x.name}</span>}
              {x.quote && <span className="mt-2 block text-soft">{x.quote}</span>}
            </>
          );
          return (
            <li key={x.key}>
              {x.href ? (
                <a href={x.href} target="_blank" rel="noopener noreferrer" className="block hover:text-wine">
                  {body}
                </a>
              ) : (
                body
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Button under a section                                               */
/* ------------------------------------------------------------------ */
export function More({ h }: { h: Heading }) {
  if (!h.moreLabel || !h.moreHref) return null;
  return (
    <p className="mt-10 px-5 text-center md:mt-12">
      <Link href={h.moreHref} className="btn-line min-w-[15rem]">
        {h.moreLabel}
      </Link>
    </p>
  );
}

/* ------------------------------------------------------------------ */
/* Wide photo with a headline over it                                   */
/* ------------------------------------------------------------------ */
export function Banner({ data }: { data: HomeData["banner"] }) {
  return (
    <section data-testid="banner" className="relative h-[72svh] min-h-[440px] overflow-hidden bg-wine-deep text-white md:h-[82vh] md:max-h-[820px]">
      <Image src={data.image} alt="" fill sizes="100vw" unoptimized={local(data.image)} className={"object-cover object-[50%_20%] " + (data.mobile ? "max-md:hidden" : "")} />
      {data.mobile && <Image src={data.mobile} alt="" fill sizes="100vw" unoptimized={local(data.mobile)} className="object-cover md:hidden" />}
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 px-5 pb-10 md:px-10 md:pb-14">
        <h2 className="max-w-2xl text-[2.6rem] md:text-[4.5rem]">{title(data)}</h2>
        {data.sub && <p className="mt-3 max-w-md text-white/90">{data.sub}</p>}
        {data.moreLabel && data.moreHref && (
          <Link href={data.moreHref} className="mt-7 inline-flex min-h-12 items-center bg-white px-8 font-medium text-wine transition-colors hover:bg-mist">
            {data.moreLabel}
          </Link>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Shop by colour: one suit from each colour family, side by side       */
/* ------------------------------------------------------------------ */
export function Colours({ data }: { data: HomeData["colours"] }) {
  return (
    <section data-testid="colours">
      <Head h={data} />
      <ul className="no-scrollbar mt-8 flex snap-x gap-2 overflow-x-auto scroll-pl-5 px-5 md:mx-10 md:gap-3 md:scroll-pl-0 md:px-0">
        {data.items.map((c) => (
          <li key={c.key} className="w-[34vw] shrink-0 snap-start sm:w-[22vw] md:w-auto md:min-w-[104px] md:flex-1">
            <Link href={`/shop?colour=${c.key}`} className="group block">
              <span className="relative block aspect-[2/3] overflow-hidden bg-mist">
                <span className="absolute inset-0 block transition-transform duration-[1.2s] ease-cloth group-hover:scale-[1.06]">
                  <ProductArt p={c.product} sizes="(max-width: 768px) 34vw, 14vw" />
                </span>
              </span>
              <span className="mt-2.5 block font-medium group-hover:underline group-hover:underline-offset-4">{c.label}</span>
              <span className="block text-[0.9rem] text-soft">
                {c.count} {c.count === 1 ? "piece" : "pieces"}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Services                                                             */
/* ------------------------------------------------------------------ */
export function Services({ data }: { data: HomeData["services"] }) {
  return (
    <section data-testid="services">
      <Head h={data} />
      <ul className="mt-8 grid gap-x-5 gap-y-10 px-5 sm:grid-cols-2 md:px-10 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none">
        {data.items.map((x, i) => {
          const body = (
            <>
              {x.image && (
                <Unroll className="relative aspect-[5/4] overflow-hidden bg-mist" delay={(i % 4) * 90}>
                  <Image src={x.image} alt="" fill sizes="(max-width: 640px) 100vw, 25vw" unoptimized={local(x.image)} className="object-cover object-top" />
                </Unroll>
              )}
              <span className="mt-4 block font-display text-[1.45rem] leading-tight group-hover:text-wine">{x.title}</span>
              {x.text && <span className="mt-1.5 block max-w-sm text-soft">{x.text}</span>}
            </>
          );
          return (
            <li key={x.key}>
              {x.href ? (
                <Link href={x.href} className="group block">
                  {body}
                </Link>
              ) : (
                body
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Latest journal posts                                                 */
/* ------------------------------------------------------------------ */
export function Journal({ data }: { data: HomeData["journal"] }) {
  return (
    <section data-testid="journal">
      <Head h={data} />
      <ul className="mt-8 grid gap-x-5 gap-y-10 px-5 md:grid-cols-3 md:px-10">
        {data.posts.map((p, i) => (
          <li key={p.slug}>
            <Link href={`/journal/${p.slug}`} className="group block">
              <JournalCover cover={p.cover} title="" i={i} className="aspect-[4/3]" />
              <span className="mt-4 block font-display text-[1.45rem] leading-snug group-hover:text-wine">{p.title}</span>
              <span className="mt-1.5 line-clamp-2 block text-soft">{p.excerpt}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Visit                                                                */
/* ------------------------------------------------------------------ */
export function Visit({ data }: { data: HomeData["visit"] }) {
  const body = (
    <>
      <h2 className="text-[2.4rem] md:text-[4.25rem]">{title(data)}</h2>
      {data.sub && <p className="mt-4 max-w-md">{data.sub}</p>}
      <ul className="mt-7 space-y-4">
        {data.stores.slice(0, 3).map((x) => (
          <li key={x.id} className="max-w-sm">
            <p className="font-medium">{x.name}</p>
            <p>
              {x.address}, {x.city}
            </p>
            {x.hours && <p>{x.hours}</p>}
            {x.mapUrl && (
              <a href={x.mapUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
                Directions
              </a>
            )}
          </li>
        ))}
      </ul>
      <Link href="/appointments" className="btn-pink mt-8">
        Book a visit or video call
      </Link>
    </>
  );
  return (
    <section>
      {data.image ? (
        <Wall image={data.image} className="md:min-h-[86vh]">
          {body}
        </Wall>
      ) : (
        <div className="px-5 md:px-10">{body}</div>
      )}
    </section>
  );
}
