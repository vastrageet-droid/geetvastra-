"use client";

import { motion } from "framer-motion";
import { ArrowUpRight, BadgeCheck, Quote, Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Scene } from "@/components/art";
import { Heading } from "@/components/shop";
import { inr } from "@/lib/data";
import type { HomeData } from "@/lib/home-types";

const isUpload = (u: string) => u.startsWith("/uploads/");

/* ------------------------------------------------------------------ */
/* Customer love                                                        */
/* ------------------------------------------------------------------ */
export function Testimonials({ data }: { data: HomeData["testimonials"] }) {
  return (
    <section id="testimonials" className="bg-white px-[5vw] py-24" data-testid="home-testimonials">
      <Heading eyebrow={data.eyebrow} pre={data.pre} word={data.word} sub={data.sub} center />
      <div className="mx-auto mt-12 max-w-6xl columns-1 gap-5 sm:columns-2 lg:columns-3">
        {data.items.map((t, i) => (
          <motion.figure
            key={t.key}
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.5, delay: (i % 3) * 0.08 }}
            className="mb-5 break-inside-avoid rounded-3xl bg-[#FAF6EF] p-6"
          >
            <Quote size={22} className="text-[#5A1A2B]/40" aria-hidden />
            <div className="mt-2 flex gap-0.5 text-[#F2B705]" aria-label={`${t.rating} out of 5 stars`}>
              {Array.from({ length: 5 }, (_, k) => (
                <Star key={k} size={14} fill={k < t.rating ? "currentColor" : "none"} aria-hidden />
              ))}
            </div>
            <blockquote className="mt-3 text-[15px] leading-relaxed text-[#3F2A2C]">{t.quote}</blockquote>
            <figcaption className="mt-4 flex items-center gap-3">
              {t.image ? (
                <Image src={t.image} alt="" width={40} height={40} className="h-10 w-10 rounded-full object-cover" unoptimized={isUpload(t.image)} />
              ) : (
                <span className="grid h-10 w-10 place-items-center rounded-full bg-[#5A1A2B] text-sm font-bold text-white">{t.name[0]}</span>
              )}
              <span className="text-sm">
                <b className="flex items-center gap-1">
                  {t.name} {t.product && <BadgeCheck size={14} className="text-[#15803D]" aria-label="Verified buyer" />}
                </b>
                <span className="text-xs text-[#6E5C57]">
                  {t.city}
                  {t.city && t.product ? " · " : ""}
                  {t.product && (
                    <Link href={`/product/${t.product.slug}`} className="hover:text-[#5A1A2B]">
                      {t.product.name}
                    </Link>
                  )}
                </span>
              </span>
            </figcaption>
          </motion.figure>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Press                                                                */
/* ------------------------------------------------------------------ */
export function Press({ data }: { data: HomeData["press"] }) {
  const quoted = data.items.filter((p) => p.quote);
  return (
    <section id="press" className="bg-[#FAF6EF] px-[5vw] py-20" data-testid="home-press">
      <p className="eyebrow text-center">{data.eyebrow}</p>
      <div className="mx-auto mt-8 flex max-w-6xl flex-wrap items-center justify-center gap-x-12 gap-y-6">
        {data.items.map((p) => {
          const logo = p.logo ? <Image src={p.logo} alt={p.name} width={160} height={48} className="h-10 w-auto object-contain opacity-70 grayscale transition hover:opacity-100 hover:grayscale-0" unoptimized={isUpload(p.logo)} /> : <span className="font-serif text-2xl font-bold tracking-tight text-[#3F2A2C]/70">{p.name}</span>;
          return p.href ? (
            <a key={p.key} href={p.href} target="_blank" rel="noopener noreferrer" aria-label={p.name}>
              {logo}
            </a>
          ) : (
            <span key={p.key}>{logo}</span>
          );
        })}
      </div>
      {quoted.length > 0 && (
        <div className="mx-auto mt-10 grid max-w-5xl gap-4 md:grid-cols-3">
          {quoted.slice(0, 3).map((p) => (
            <figure key={p.key} className="rounded-2xl bg-white p-5 text-center">
              <blockquote className="text-sm italic text-[#3F2A2C]">“{p.quote}”</blockquote>
              <figcaption className="mt-2 text-xs font-bold uppercase tracking-wider text-[#A2918B]">{p.name}</figcaption>
            </figure>
          ))}
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Celebrity closet & Real brides (photo-led cards)                     */
/* ------------------------------------------------------------------ */
type PhotoCard = { key: string; name: string; image: string; sub: string; text: string; product?: { slug: string; name: string; price: number } };

function PhotoRail({ id, data, cards, arch }: { id: string; data: { eyebrow: string; pre: string; word: string; sub: string }; cards: PhotoCard[]; arch?: boolean }) {
  return (
    <section id={id} className="overflow-hidden px-[5vw] py-24" data-testid={`home-${id}`}>
      <Heading eyebrow={data.eyebrow} pre={data.pre} word={data.word} sub={data.sub} />
      <div className="-mx-[5vw] mt-10 flex snap-x gap-5 overflow-x-auto px-[5vw] pb-4 [scrollbar-width:none]">
        {cards.map((c, i) => (
          <motion.article
            key={c.key}
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: Math.min(i, 4) * 0.07 }}
            className="w-[260px] shrink-0 snap-start md:w-[300px]"
          >
            <div className="relative aspect-[3/4] overflow-hidden bg-[#EDE7DF]" style={{ borderRadius: arch ? "999px 999px 24px 24px" : 24 }}>
              <Scene k={c.image} alt={c.name} sizes="300px" />
            </div>
            <p className="mt-3 text-lg font-bold">{c.name}</p>
            {c.sub && <p className="text-xs font-semibold uppercase tracking-wider text-[#A2918B]">{c.sub}</p>}
            {c.text && <p className="mt-1 text-sm text-[#58423F]">{c.text}</p>}
            {c.product && (
              <Link href={`/product/${c.product.slug}`} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-[#5A1A2B]">
                {c.product.name} · {inr(c.product.price)} <ArrowUpRight size={14} aria-hidden />
              </Link>
            )}
          </motion.article>
        ))}
      </div>
    </section>
  );
}

export function CelebCloset({ data }: { data: HomeData["celebs"] }) {
  return <PhotoRail id="celebs" data={data} cards={data.items.map((c) => ({ key: c.key, name: c.name, image: c.image, sub: "", text: c.caption, product: c.product }))} />;
}

export function RealBrides({ data }: { data: HomeData["brides"] }) {
  return <PhotoRail id="brides" arch data={data} cards={data.items.map((c) => ({ key: c.key, name: c.name, image: c.image, sub: c.city, text: c.story, product: c.product }))} />;
}
