"use client";

import { motion, useScroll, useTransform, type MotionValue } from "framer-motion";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Scene } from "@/components/art";
import { inr } from "@/lib/data";
import type { HomeData } from "@/lib/home-types";

type Look = HomeData["lookbook"]["items"][number];
type Step = HomeData["spotlight"]["items"][number];

const pad2 = (n: number) => String(n).padStart(2, "0");

function ShopLink({ product, dark = false }: { product: Look["product"]; dark?: boolean }) {
  if (!product) return null;
  return (
    <Link
      href={`/product/${product.slug}`}
      className={
        "group/link inline-flex items-center gap-1.5 border-b pb-0.5 text-sm font-semibold transition-colors " +
        (dark ? "border-[#D4B06A]/50 text-[#EBDDBF] hover:border-[#D4B06A]" : "border-[#5A1A2B]/30 text-[#5A1A2B] hover:border-[#5A1A2B]")
      }
    >
      Shop this look · {inr(product.price)}
      <ArrowUpRight size={15} className="transition-transform group-hover/link:-translate-y-0.5 group-hover/link:translate-x-0.5" aria-hidden />
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/* The Lookbook — pinned gallery that slides sideways as you scroll      */
/* ------------------------------------------------------------------ */
function LookFrame({ it, n }: { it: Look; n: number }) {
  return (
    <figure className={"group relative w-[72vw] shrink-0 sm:w-[46vw] md:w-[30vw] md:max-w-[400px] " + (n % 2 === 0 ? "md:translate-y-12" : "md:-translate-y-4")} data-testid="lookbook-card">
      {/* outlined number over the frame's top corner */}
      <span
        aria-hidden
        className="pointer-events-none absolute -top-9 left-5 z-20 font-serif text-[64px] font-semibold italic leading-none text-[#F6EFE4] md:-top-12 md:text-[88px]"
        style={{ WebkitTextStroke: "1.2px #7F5F26", paintOrder: "stroke fill" }}
      >
        {pad2(n)}
      </span>
      {/* print with a cream mat and a gold hairline */}
      <div className="relative z-10 rounded-[30px] bg-[#FBF7F0] p-2.5 shadow-[0_30px_60px_-30px_rgba(58,15,27,0.55)] ring-1 ring-[#7F5F26]/30">
        <div className="relative aspect-[3/4] overflow-hidden rounded-[22px]">
          <div className="absolute inset-0 transition-transform duration-[1.2s] ease-out group-hover:scale-[1.06]">
            <Scene k={it.image} alt={it.title} sizes="(max-width: 640px) 72vw, (max-width: 768px) 46vw, 400px" />
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-[#2A0B14]/75 via-[#2A0B14]/20 to-transparent" />
          <figcaption className="absolute inset-x-0 bottom-0 p-5 text-[#F6EFE4]">
            {it.caption && <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[#EBDDBF]/90">{it.caption}</p>}
            <p className="mt-1 font-serif text-[28px] font-semibold italic leading-tight">{it.title}</p>
          </figcaption>
        </div>
      </div>
      <div className="relative z-10 mt-4 min-h-6 px-1">
        <ShopLink product={it.product} />
      </div>
    </figure>
  );
}

export function Lookbook({ data }: { data: HomeData["lookbook"] }) {
  const section = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState(0);
  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end end"] });
  const x = useTransform(scrollYProgress, (p) => -p * shift);
  const ghost = useTransform(scrollYProgress, [0, 1], ["5%", "-35%"]);
  const bar = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);
  const items = data.items;

  useEffect(() => {
    const measure = () => {
      const t = track.current;
      if (t) setShift(Math.max(0, t.scrollWidth - window.innerWidth));
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (track.current) ro.observe(track.current);
    window.addEventListener("resize", measure);
    return () => (ro.disconnect(), window.removeEventListener("resize", measure));
  }, [items.length]);

  if (!items.length) return null;

  return (
    // height = how much vertical scrolling drives the sideways slide
    <section ref={section} id="lookbook" className="relative bg-[#F6EFE4]" style={{ height: `calc(100vh + ${shift}px)` }} data-testid="lookbook">
      <div className="sticky top-0 flex h-screen flex-col justify-center overflow-hidden">
        <motion.p
          aria-hidden
          style={{ x: ghost }}
          className="pointer-events-none absolute top-[14vh] whitespace-nowrap font-serif text-[28vw] font-semibold italic leading-none text-[#7F5F26]/[0.06] md:text-[18vw]"
        >
          Lookbook · Lookbook
        </motion.p>

        <motion.div ref={track} style={{ x }} className="relative flex items-center gap-10 pl-[6vw] pr-[6vw] pt-16 md:gap-16">
          {/* intro panel */}
          <div className="w-[78vw] shrink-0 sm:w-[52vw] md:w-[34vw]">
            {data.eyebrow && <p className="eyebrow mb-3">{data.eyebrow}</p>}
            <h2 className="text-4xl font-extrabold leading-[1.02] tracking-tight text-[#2B1018] md:text-6xl">
              {data.pre} <span className="grad">{data.word}</span>
            </h2>
            {data.sub && <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#6E5C57]">{data.sub}</p>}
            <p className="mt-8 inline-flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.3em] text-[#7F5F26]">
              Scroll to browse <ArrowRight size={14} className="animate-pulse" aria-hidden />
            </p>
          </div>

          {items.map((it, i) => (
            <LookFrame key={it.key} it={it} n={i + 1} />
          ))}

          {/* closing card */}
          <Link
            href="/shop"
            className="group grid aspect-[3/4] w-[60vw] shrink-0 place-items-center rounded-[30px] bg-[#3A0F1B] p-8 text-center text-[#F6EFE4] ring-1 ring-[#D4B06A]/40 transition-colors hover:bg-[#4A1422] sm:w-[36vw] md:w-[22vw] md:max-w-[300px]"
          >
            <span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/mark-dark.png" alt="" className="mx-auto h-14 w-14" />
              <span className="mt-5 block font-serif text-3xl font-semibold italic">See the full collection</span>
              <span className="mt-5 inline-grid h-11 w-11 place-items-center rounded-full bg-[#D4B06A] text-[#3A0F1B] transition-transform group-hover:translate-x-1">
                <ArrowRight size={18} aria-hidden />
              </span>
            </span>
          </Link>
        </motion.div>

        {/* progress */}
        <div className="absolute inset-x-[6vw] bottom-[7vh] flex items-center gap-4">
          <span className="font-serif text-sm italic text-[#7F5F26]">{pad2(1)}</span>
          <div className="relative h-px flex-1 bg-[#7F5F26]/20">
            <motion.div style={{ width: bar }} className="absolute inset-y-0 left-0 bg-[#7F5F26]" />
          </div>
          <span className="font-serif text-sm italic text-[#7F5F26]">{pad2(items.length)}</span>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* On the Model — cards that stack as you scroll                       */
/* ------------------------------------------------------------------ */
function StackCard({ it, i, n, progress }: { it: Step; i: number; n: number; progress: MotionValue<number> }) {
  // cards underneath shrink a little as the next ones arrive
  const scale = useTransform(progress, [i / n, 1], [1, 1 - (n - 1 - i) * 0.05]);
  const light = i % 2 === 1;
  return (
    <div className="sticky top-0 flex h-screen items-start justify-center pt-[10vh] md:pt-[11vh]" data-testid="spotlight-step">
      <motion.article
        style={{ scale, top: i * 18 }}
        className={
          "relative mx-auto grid h-[78vh] w-full max-w-6xl grid-rows-[36vh_1fr] md:grid-rows-1 origin-top overflow-hidden rounded-[32px] shadow-[0_-20px_60px_-30px_rgba(0,0,0,0.6)] md:h-[76vh] md:grid-cols-[1.05fr_1fr] " +
          (light ? "bg-[#F6EFE4] text-[#2B1018]" : "bg-[#5A1A2B] text-[#F6EFE4] ring-1 ring-[#D4B06A]/25")
        }
      >
        <div className="relative h-full">
          <Scene k={it.image} alt={it.title} sizes="(max-width: 768px) 92vw, 600px" />
          <span className="absolute left-5 top-5 rounded-full bg-[#2A0B14]/55 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.25em] text-[#EBDDBF] backdrop-blur">
            Step {i + 1} of {n}
          </span>
        </div>
        <div className="flex flex-col justify-center gap-2.5 p-5 md:gap-4 md:p-14">
          <p className={"font-serif text-5xl font-semibold italic leading-none md:text-8xl " + (light ? "text-[#7F5F26]/70" : "text-[#D4B06A]/70")}>{pad2(i + 1)}</p>
          <h3 className="text-2xl font-extrabold leading-tight md:text-5xl">{it.title}</h3>
          {it.text && <p className={"max-w-md text-sm leading-relaxed md:text-base " + (light ? "text-[#58423F]" : "text-[#F6EFE4]/75")}>{it.text}</p>}
          <div className="mt-2">
            <ShopLink product={it.product} dark={!light} />
          </div>
        </div>
      </motion.article>
    </div>
  );
}

export function Spotlight({ data }: { data: HomeData["spotlight"] }) {
  const wrap = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: wrap, offset: ["start start", "end end"] });
  const items = data.items;
  if (!items.length) return null;

  return (
    <section id="spotlight" className="relative bg-[#3A0F1B] px-[4vw] pb-16 pt-28 text-[#F6EFE4]" data-testid="spotlight">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_80%_0%,rgba(212,176,106,0.14),transparent_55%)]" />
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: 0.7 }}
        className="relative mx-auto max-w-6xl text-center"
      >
        {data.eyebrow && <p className="eyebrow mb-3 !text-[#D4B06A]">{data.eyebrow}</p>}
        <h2 className="text-4xl font-extrabold tracking-tight md:text-6xl">
          {data.pre} <span className="grad-gold">{data.word}</span>
        </h2>
        {data.sub && <p className="mx-auto mt-4 max-w-lg text-sm text-[#F6EFE4]/70">{data.sub}</p>}
      </motion.div>
      <div ref={wrap} className="relative mt-10">
        {items.map((it, i) => (
          <StackCard key={it.key} it={it} i={i} n={items.length} progress={scrollYProgress} />
        ))}
      </div>
    </section>
  );
}
