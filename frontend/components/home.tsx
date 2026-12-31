"use client";

import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Unroll } from "@/components/reveal";
import { Cloth, ProductArt } from "@gv/shared/ui/product-art";
import { ProductCard, Stars } from "@/components/store/ui";
import { inr } from "@/lib/data";
import type { HCard, Heading, HLink, HomeData } from "@/lib/home-types";

const local = (u: string) => u.startsWith("/uploads/");
const title = (h: Heading) => [h.pre, h.word].filter(Boolean).join(" ");

function Head({ h, className = "", children }: { h: Heading; className?: string; children?: React.ReactNode }) {
  return (
    <div className={"flex flex-wrap items-end justify-between gap-x-10 gap-y-4 px-5 md:px-10 " + className}>
      <div className="max-w-xl">
        <h2 className="text-[2rem] md:text-[2.75rem]">{title(h)}</h2>
        {h.sub && <p className="mt-2 text-soft">{h.sub}</p>}
      </div>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Opening film: the walk through the showroom, held on its last frame  */
/* ------------------------------------------------------------------ */
export function Hero({ data }: { data: HomeData["hero"] }) {
  const film = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<"wait" | "play" | "pause">("wait");
  useEffect(() => {
    const v = film.current;
    if (!v || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    v.src = matchMedia("(max-width: 767px)").matches ? "/film/showroom-m.mp4" : "/film/showroom.mp4";
    v.play().catch(() => {});
  }, []);
  const toggle = () => {
    const v = film.current!;
    if (!v.src) v.src = innerWidth < 768 ? "/film/showroom-m.mp4" : "/film/showroom.mp4";
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  };
  return (
    <section id="home" className="relative h-[calc(100svh-36px)] min-h-[540px] overflow-hidden bg-[#2b2320] text-white">
      {data.image ? (
        <Image src={data.image} alt="" fill priority sizes="100vw" unoptimized={local(data.image)} className="object-cover" />
      ) : (
        <>
          <picture>
            <source media="(max-width: 767px)" srcSet="/film/showroom-m.webp" />
            <img src="/film/showroom.webp" alt="Rails of embroidered suits in the GeetVastra showroom" className="absolute inset-0 h-full w-full object-cover" fetchPriority="high" />
          </picture>
          <video
            ref={film}
            muted
            playsInline
            preload="auto"
            aria-hidden
            onPlaying={() => setState("play")}
            onPause={() => setState("pause")}
            className={"absolute inset-0 h-full w-full object-cover transition-opacity duration-500 md:object-[70%_50%] " + (state === "wait" ? "opacity-0" : "opacity-100")}
          />
        </>
      )}
      <div className="absolute inset-0 bg-[linear-gradient(to_top,rgb(30_12_16/0.72),rgb(30_12_16/0.18)_45%,transparent_65%,rgb(30_12_16/0.35))]" />
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-6 px-5 pb-10 md:px-10 md:pb-14">
        <div className="max-w-[34rem]">
          <h1 className="text-[2.35rem] leading-[1.08] md:text-[3.5rem]">{data.title}</h1>
          {data.sub && <p className="mt-4 max-w-sm text-white/90">{data.sub}</p>}
          <div className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-4">
            {data.cta1Label && (
              <Link href={data.cta1Href || "/shop"} className="inline-flex min-h-12 items-center bg-white px-8 font-medium text-wine transition-colors hover:bg-mist">
                {data.cta1Label}
              </Link>
            )}
            {data.cta2Label && (
              <Link href={data.cta2Href || "/shop"} className="link font-medium">
                {data.cta2Label}
              </Link>
            )}
          </div>
        </div>
        {!data.image && (
          <button type="button" onClick={toggle} aria-label={state === "play" ? "Pause the film" : "Play the film"} className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/50 transition-colors hover:bg-white hover:text-wine">
            {state === "play" ? <Pause size={16} aria-hidden /> : <Play size={16} className="ml-0.5" aria-hidden />}
          </button>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Shop by style                                                        */
/* ------------------------------------------------------------------ */
export function Styles({ data }: { data: HomeData["styles"] }) {
  return (
    <section>
      <Head h={data} />
      <ul className="no-scrollbar mt-8 flex snap-x gap-3 overflow-x-auto scroll-pl-5 px-5 md:grid md:grid-cols-4 md:gap-5 md:px-10">
        {data.items.map((c, i) => (
          <li key={c.slug} className="w-[44vw] shrink-0 snap-start md:w-auto">
            <Link href={`/category/${c.slug}`} className="group block">
              <Unroll className="relative block aspect-[4/5] overflow-hidden bg-mist" delay={(i % 4) * 90}>
                <span className="absolute inset-0 block transition-transform duration-[1.2s] ease-cloth group-hover:scale-[1.04]">
                  <ProductArt p={c.product} sizes="(max-width: 768px) 44vw, 25vw" />
                </span>
              </Unroll>
              <span className="mt-3 block text-[1.05rem] group-hover:underline group-hover:underline-offset-4">{c.name}</span>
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
export function Carousel({ data, items, href, cta, wished }: { data: Heading; items: HCard[]; href: string; cta: string; wished: number[] }) {
  const row = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  const measure = () => {
    const el = row.current!;
    setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
  };
  useEffect(measure, []);
  const go = (d: number) => row.current!.scrollBy({ left: d * row.current!.clientWidth * 0.8, behavior: "smooth" });
  const arrow = "grid h-11 w-11 place-items-center rounded-full border border-line transition-colors hover:border-wine disabled:opacity-35 disabled:hover:border-line";
  return (
    <section>
      <Head h={data}>
        <div className="flex items-center gap-6">
          <Link href={href} className="link font-medium text-wine">
            {cta}
          </Link>
          <div className="hidden gap-2 md:flex">
            <button type="button" className={arrow} disabled={edge.start} onClick={() => go(-1)} aria-label={`Previous in ${title(data)}`}>
              <ChevronLeft size={18} aria-hidden />
            </button>
            <button type="button" className={arrow} disabled={edge.end} onClick={() => go(1)} aria-label={`More in ${title(data)}`}>
              <ChevronRight size={18} aria-hidden />
            </button>
          </div>
        </div>
      </Head>
      <ul ref={row} onScroll={measure} className="no-scrollbar mt-8 flex snap-x gap-3 overflow-x-auto scroll-pl-5 px-5 md:gap-5 md:scroll-pl-10 md:px-10">
        {items.map((p, i) => (
          <li key={p.key} className="w-[62vw] shrink-0 snap-start sm:w-[38vw] lg:w-[23vw]">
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

/* ------------------------------------------------------------------ */
/* Lookbook                                                             */
/* ------------------------------------------------------------------ */
const Buy = ({ p }: { p?: HLink }) =>
  p ? (
    <Link href={`/product/${p.slug}`} className="link mt-2 inline-block font-medium text-wine">
      {p.name}, {inr(p.price)}
    </Link>
  ) : null;

export function Lookbook({ data }: { data: HomeData["lookbook"] }) {
  const [lead, ...rest] = data.items;
  return (
    <section className="grid gap-x-5 gap-y-10 px-5 md:grid-cols-12 md:px-10">
      <figure className="md:col-span-6">
        <Unroll className="relative aspect-[4/5] overflow-hidden bg-mist">
          <Image src={lead.image} alt={lead.title + ". " + lead.caption} fill sizes="(max-width: 768px) 100vw, 50vw" unoptimized={local(lead.image)} className="object-cover" />
        </Unroll>
        <Caption it={lead} />
      </figure>
      <div className="flex flex-col justify-between gap-12 md:col-span-6 md:pl-[4vw]">
        <div className="max-w-md">
          <h2 className="text-[2rem] md:text-[2.75rem]">{title(data)}</h2>
          {data.sub && <p className="mt-3 text-soft">{data.sub}</p>}
          <Buy p={lead.product} />
        </div>
        <div className="grid grid-cols-2 gap-4 md:gap-5">
          {rest.map((it, i) => (
            <figure key={it.key}>
              <Unroll className="relative aspect-[4/5] overflow-hidden bg-mist" delay={(i + 1) * 120}>
                <Image src={it.image} alt={it.title + ". " + it.caption} fill sizes="(max-width: 768px) 50vw, 25vw" unoptimized={local(it.image)} className="object-cover" />
              </Unroll>
              <Caption it={it} />
              <Buy p={it.product} />
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

const Caption = ({ it }: { it: { title: string; caption: string } }) => (
  <figcaption className="mt-3 text-[0.95rem]">
    <span className="font-medium">{it.title}</span>
    {it.caption && <span className="block text-soft">{it.caption}</span>}
  </figcaption>
);

/* ------------------------------------------------------------------ */
/* Shop by occasion: big names, with a suit for the one you point at    */
/* ------------------------------------------------------------------ */
export function Occasions({ data }: { data: HomeData["occasions"] }) {
  const [at, setAt] = useState(0);
  return (
    <section className="grid items-stretch bg-mist md:grid-cols-2">
      <div className="px-5 py-14 md:px-10 md:py-24">
        <h2 className="text-lg text-soft">{title(data)}</h2>
        <ul className="mt-6">
          {data.items.map((o, i) => (
            <li key={o.name}>
              <Link
                href={`/shop?occasion=${encodeURIComponent(o.name)}`}
                onMouseEnter={() => setAt(i)}
                onFocus={() => setAt(i)}
                className={"block py-1.5 font-display text-[2.6rem] leading-tight transition-colors duration-300 md:text-[4.2rem] " + (i === at ? "text-wine" : "text-wine/75 md:text-wine/35")}
              >
                {o.name}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="relative hidden min-h-[520px] overflow-hidden md:block">
        {data.items.map((o, i) => (
          <div key={o.name} className={"absolute inset-0 transition-[clip-path] duration-1000 ease-cloth " + (i === at ? "[clip-path:inset(0)]" : "[clip-path:inset(0_0_100%_0)]")}>
            <ProductArt p={o.product} sizes="50vw" />
          </div>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Made to measure                                                      */
/* ------------------------------------------------------------------ */
export function Steps({ data }: { data: HomeData["spotlight"] }) {
  return (
    <section className="px-5 md:px-10">
      <h2 className="text-[2rem] md:text-[2.75rem]">{title(data)}</h2>
      {data.sub && <p className="mt-2 max-w-xl text-soft">{data.sub}</p>}
      <ol className="mt-10 grid gap-10 md:auto-cols-fr md:grid-flow-col md:gap-12">
        {data.items.map((s, i) => (
          <li key={s.key} className="border-t border-wine pt-5">
            <p className="font-display text-xl">
              {i + 1}. {s.title}
            </p>
            <p className="mt-2 max-w-sm text-soft">{s.text}</p>
          </li>
        ))}
      </ol>
      <Link href="/policies/size-guide" className="link mt-9 inline-block font-medium text-wine">
        Read the size guide
      </Link>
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
          <li key={q.key} className="w-[78vw] shrink-0 snap-start sm:w-[44vw] lg:w-[27vw]">
            <Stars value={q.rating} />
            <blockquote className="mt-3 text-lg leading-relaxed">{q.quote}</blockquote>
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
/* Visit                                                                */
/* ------------------------------------------------------------------ */
export function Visit({ data }: { data: HomeData["visit"] }) {
  return (
    <section className="grid gap-10 px-5 md:grid-cols-12 md:px-10">
      {data.image && (
        <Unroll className="relative aspect-[16/10] overflow-hidden bg-mist md:col-span-7">
          <Image src={data.image} alt="The GeetVastra showroom" fill sizes="(max-width: 768px) 100vw, 60vw" unoptimized={local(data.image)} className="object-cover" />
        </Unroll>
      )}
      <div className="self-center md:col-span-5 md:pl-[3vw]">
        <h2 className="text-[2rem] md:text-[2.75rem]">{title(data)}</h2>
        {data.sub && <p className="mt-3 max-w-md text-soft">{data.sub}</p>}
        <ul className="mt-6 space-y-4">
          {data.stores.slice(0, 3).map((x) => (
            <li key={x.id}>
              <p className="font-medium">{x.name}</p>
              <p className="text-soft">
                {x.address}, {x.city}
              </p>
              {x.hours && <p className="text-soft">{x.hours}</p>}
              {x.mapUrl && (
                <a href={x.mapUrl} target="_blank" rel="noopener noreferrer" className="text-wine underline underline-offset-4">
                  Directions
                </a>
              )}
            </li>
          ))}
        </ul>
        <Link href="/appointments" className="btn-pink mt-8">
          Book a visit or video call
        </Link>
      </div>
    </section>
  );
}
