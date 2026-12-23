"use client";

import { LazyVideo } from "./lazy-video";
import { ArrowRight, Pause, Play, Sparkle } from "lucide-react";
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import { useCallback, useEffect, useState } from "react";
import { hasPhoto, ModelFigure, Scene } from "./art";
import { useCart } from "./cart";
import { Heading } from "./shop";
import { inr, SKIN } from "@/lib/data";
import type { HomeData } from "@/lib/home-types";

type Muse = HomeData["muses"]["items"][number];

/* ------------------------------------------------------------------ */
/* Ten silks. Ten muses.                                                */
/* ------------------------------------------------------------------ */
export function TenMuses({ data }: { data: HomeData["muses"] }) {
  const MUSES = data.items;
  const [all, setAll] = useState(false);
  const { add } = useCart();
  return (
    <section id="muse" className="relative overflow-hidden bg-white pb-16 pt-28">
      <div className="flex flex-wrap items-end justify-between gap-6 px-[5vw]">
        <Heading eyebrow={data.eyebrow} pre={data.pre} word={data.word} sub={data.sub} />
        <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold">
          View all
          <button
            onClick={() => setAll((v) => !v)}
            className={"relative h-7 w-12 rounded-full transition-colors " + (all ? "bg-[#5A1A2B]" : "bg-black/15")}
            aria-pressed={all}
            aria-label="View all"
          >
            <motion.span layout className={"absolute top-1 h-5 w-5 rounded-full bg-white shadow " + (all ? "right-1" : "left-1")} />
          </button>
        </label>
      </div>

      <LayoutGroup>
        <motion.div layout className={all ? "mt-10 grid grid-cols-2 gap-5 px-[5vw] md:grid-cols-5" : "no-scrollbar mt-10 flex gap-5 overflow-x-auto px-[5vw] pb-4"}>
          {MUSES.map((m, i) => (
            <motion.article
              layout
              key={m.id}
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: (i % 5) * 0.07, layout: { type: "spring", damping: 25 } }}
              className={"group shrink-0 " + (all ? "" : "w-[230px]")}
            >
              <div className="relative h-[290px] overflow-hidden rounded-[22px]" style={{ background: m.bg }}>
                <span className="absolute left-3 top-3 z-10 rounded-full bg-white/80 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider backdrop-blur">{m.tag}</span>
                <Scene k={m.image ?? "muse-" + m.id} alt={m.name + " salwar suit"} className="transition-transform duration-700 group-hover:scale-110" sizes="240px">
                  <div className="absolute inset-x-0 bottom-[-6%] flex h-[100%] justify-center transition-transform duration-700 group-hover:scale-110">
                    <ModelFigure silk={m} skin={SKIN[i % SKIN.length]} flip={i % 2 === 0} className="h-full" />
                  </div>
                </Scene>
                <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/25 to-transparent" />
              </div>
              <div className="mt-3 px-1">
                <h3 className="font-bold leading-tight">{m.name}</h3>
                <p className="text-xs text-[#A2918B]">{m.line}</p>
                <div className="mt-2 flex items-center justify-between">
                  <span className="font-semibold">{inr(m.price)}</span>
                  <button
                    onClick={() => add({ slug: m.slug, name: m.name, line: m.line, price: m.price, color: m.body, border: m.border })}
                    className="rounded-full bg-[#2A0B14] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#5A1A2B]"
                  >
                    Add
                  </button>
                </div>
              </div>
            </motion.article>
          ))}
        </motion.div>
      </LayoutGroup>

      {data.marquee.length > 0 && (
        <div className="mt-12 overflow-hidden border-y border-black/5 py-4">
          <div className="marquee-slow flex w-max whitespace-nowrap font-serif text-4xl italic text-[#5A1A2B] md:text-5xl">
            {[0, 1].map((k) => (
              <span key={k} className="pr-12" aria-hidden={k === 1 || undefined}>
                {[...data.marquee, ...data.marquee].map((t, i) => (
                  <span key={i}>
                    {t} <Sparkle size={12} className="inline-block -mt-0.5 fill-[#D4B06A] text-[#D4B06A]" aria-hidden />{" "}
                  </span>
                ))}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Feel the drape                                                       */
/* ------------------------------------------------------------------ */
function DrapeTile({ i, muses }: { i: number; muses: Muse[] }) {
  const m = muses[i % muses.length];
  return (
    <div className="relative h-[210px] shrink-0 overflow-hidden rounded-2xl shadow-md" style={{ background: `linear-gradient(160deg, ${m.bg}, ${m.body}55)` }}>
      <Scene k={m.image ?? "muse-" + m.id} alt={m.name} sizes="200px">
        <div className="absolute inset-x-0 bottom-[-20%] flex h-[130%] justify-center">
          <ModelFigure silk={m} skin={SKIN[(i + 2) % SKIN.length]} flip={i % 2 === 1} className="h-full" />
        </div>
      </Scene>
      {i % 4 === 2 && <span className="absolute right-3 top-3 rounded bg-white px-2 py-0.5 text-[10px] font-black text-[#5A1A2B]">SALE</span>}
    </div>
  );
}

export function FeelTheDrape({ data, muses }: { data: HomeData["drape"]; muses: Muse[] }) {
  const DRAPE_VIDEO = data.video;
  const { addMany } = useCart();
  const [playing, setPlaying] = useState(true);
  const col = (offset: number) => Array.from({ length: 10 }, (_, k) => k + offset);
  const hero = data.items[0];
  const tiles = muses.length ? muses : data.items.map((x) => ({ ...x, bg: "#F2EBE0", tag: "" }));
  return (
    <section id="drape" className="relative overflow-hidden bg-[#FAF6EF] px-[4vw] py-24">
      <Heading eyebrow={data.eyebrow} pre={data.pre} word={data.word} sub={data.sub} center />
      <div className="mt-10 grid h-[620px] grid-cols-1 gap-5 md:grid-cols-[200px_1fr_200px]">
        <div className="relative hidden overflow-hidden md:block">
          <div className={"col-up flex flex-col gap-5 " + (playing ? "" : "[animation-play-state:paused]")}>
            {[...col(0), ...col(0)].map((n, k) => (
              <DrapeTile key={k} i={n} muses={tiles} />
            ))}
          </div>
        </div>

        <div className="flex flex-col items-center justify-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
            className="relative aspect-[16/10] w-full overflow-hidden rounded-[28px] shadow-[0_40px_80px_-40px_rgba(0,0,0,0.6)]"
          >
            {DRAPE_VIDEO ? (
              <LazyVideo src={DRAPE_VIDEO} className="h-full w-full object-cover" />
            ) : hasPhoto(data.image || "drape") ? (
              <motion.div className="absolute inset-0" animate={playing ? { scale: [1, 1.08, 1] } : {}} transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}>
                <Scene k={data.image || "drape"} alt="Model twirling in a red sharara suit" sizes="(max-width: 768px) 100vw, 60vw" />
              </motion.div>
            ) : (
              <div className="absolute inset-0 bg-gradient-to-b from-[#2563EB] via-[#1D4ED8] to-[#0F766E]">
                <div className="absolute inset-x-0 bottom-0 h-[28%] bg-gradient-to-b from-[#14B8A6] to-[#0F766E]" />
                <motion.div
                  className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/15 to-transparent"
                  animate={playing ? { x: ["-100%", "300%"] } : {}}
                  transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
                />
                <motion.div
                  className="absolute bottom-[-4%] left-1/2 h-[104%] -translate-x-1/2"
                  animate={playing ? { rotate: [-3, 3, -3], x: ["-52%", "-48%", "-52%"], scale: [1, 1.04, 1] } : {}}
                  transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
                  style={{ transformOrigin: "50% 100%" }}
                >
                  {hero && <ModelFigure silk={{ ...hero, pattern: "plain" }} skin={SKIN[1]} className="h-full" sway />}
                </motion.div>
              </div>
            )}
            <button
              onClick={() => setPlaying((p) => !p)}
              className="absolute bottom-4 left-1/2 grid h-10 w-10 -translate-x-1/2 place-items-center rounded-full bg-black/40 text-white backdrop-blur"
              aria-label={playing ? "Pause" : "Play"}
            >
              {playing ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}
            </button>
          </motion.div>
          <button
            className="btn-pink mt-6"
            onClick={() =>
              addMany(
                data.items.map((m) => ({ slug: m.slug, name: m.name, line: m.line, price: m.price, color: m.body, border: m.border })),
                "The drape collection is in your cart",
              )
            }
          >
            {data.cta} <span className="knob"><ArrowRight size={15} strokeWidth={2.5} /></span>
          </button>
        </div>

        <div className="relative hidden overflow-hidden md:block">
          <div className={"col-down flex flex-col gap-5 " + (playing ? "" : "[animation-play-state:paused]")}>
            {[...col(5), ...col(5)].map((n, k) => (
              <DrapeTile key={k} i={n} muses={tiles} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Silk, in motion — reels + story viewer                               */
/* ------------------------------------------------------------------ */
type Reel = HomeData["reels"]["items"][number];

function ReelArt({ r, i, big = false }: { r: Reel; i: number; big?: boolean }) {
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: `linear-gradient(170deg, ${r.scene[0]}, ${r.scene[1]})` }}>
      {(hasPhoto(r.image) || hasPhoto("reel-" + r.id) || hasPhoto("muse-" + r.id)) ? (
        <motion.div className="absolute inset-0" animate={{ scale: [1, big ? 1.12 : 1.06, 1] }} transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}>
          <Scene k={r.image ?? (hasPhoto("reel-" + r.id) ? "reel-" + r.id : "muse-" + r.id)} alt={r.name} sizes={big ? "50vh" : "160px"} />
        </motion.div>
      ) : (
      <>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.25),transparent_50%)]" />
      <motion.div
        className="absolute bottom-[-6%] left-1/2 h-[92%] -translate-x-1/2"
        animate={{ scale: [1, big ? 1.08 : 1.04, 1], rotate: [-1.5, 1.5, -1.5] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        style={{ transformOrigin: "50% 100%" }}
      >
        <ModelFigure silk={r} skin={SKIN[i % SKIN.length]} flip={i % 2 === 1} className="h-full" sway />
      </motion.div>
      </>
      )}
      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/80 to-transparent" />
    </div>
  );
}

function StoryViewer({ start, onClose, REELS }: { start: number; onClose: () => void; REELS: Reel[] }) {
  const [i, setI] = useState(start);
  const [paused, setPaused] = useState(false);
  const { add } = useCart();
  const r = REELS[i];
  const next = useCallback(() => (i < REELS.length - 1 ? setI(i + 1) : onClose()), [i, onClose, REELS.length]);
  const prev = () => setI((v) => Math.max(0, v - 1));
  const [progress, setProgress] = useState(0);

  useEffect(() => setProgress(0), [i]);
  useEffect(() => {
    if (paused) return;
    let raf = 0;
    let last = performance.now();
    const tick = (t: number) => {
      const dt = t - last;
      last = t;
      setProgress((p) => Math.min(1, p + dt / 6000));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paused, i]);
  useEffect(() => {
    if (progress >= 1) next();
  }, [progress, next]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") setI((v) => Math.max(0, v - 1));
    };
    window.addEventListener("keydown", k);
    document.body.classList.add("locked");
    return () => {
      window.removeEventListener("keydown", k);
      document.body.classList.remove("locked");
    };
  }, [next, onClose]);

  const Peek = ({ j, side }: { j: number; side: "l" | "r" }) =>
    j >= 0 && j < REELS.length ? (
      <motion.button
        key={"peek" + j}
        initial={{ opacity: 0, x: side === "l" ? -30 : 30 }}
        animate={{ opacity: 0.85, x: 0 }}
        onClick={() => setI(j)}
        className="relative hidden h-[34vh] w-[19vh] shrink-0 overflow-hidden rounded-xl md:block"
      >
        <ReelArt r={REELS[j]} i={j} />
        <span className="absolute bottom-2 left-2 right-2 text-left text-xs font-semibold text-white">{REELS[j].name}</span>
      </motion.button>
    ) : (
      <div className="hidden w-[19vh] md:block" />
    );

  return (
    <motion.div className="fixed inset-0 z-[95] flex items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div
        key={"bg" + i}
        className="absolute inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        style={{ background: `radial-gradient(circle at 50% 40%, ${r.scene[0]}, ${r.scene[1]} 55%, #0b0708)` }}
      />
      <div className="absolute inset-0 bg-black/55 backdrop-blur-2xl" onClick={onClose} />
      <button onClick={onClose} className="absolute right-6 top-6 z-10 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-2xl text-white hover:bg-white/20" aria-label="Close">
        ×
      </button>

      <div className="relative z-10 flex items-center gap-8">
        <Peek j={i - 1} side="l" />
        <AnimatePresence mode="wait">
          <motion.div
            key={i}
            initial={{ opacity: 0, rotateY: 25, scale: 0.92 }}
            animate={{ opacity: 1, rotateY: 0, scale: 1 }}
            exit={{ opacity: 0, rotateY: -25, scale: 0.92 }}
            transition={{ duration: 0.4 }}
            className="relative aspect-[9/16] h-[82vh] max-w-[92vw] overflow-hidden rounded-2xl shadow-2xl"
            onPointerDown={() => setPaused(true)}
            onPointerUp={() => setPaused(false)}
            onPointerLeave={() => setPaused(false)}
          >
            <ReelArt r={r} i={i} big />
            {/* progress */}
            <div className="absolute inset-x-3 top-3 flex gap-1">
              {REELS.map((_, j) => (
                <div key={j} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/30">
                  {j < i && <div className="h-full w-full bg-white" />}
                  {j === i && <div className="h-full bg-white" style={{ width: progress * 100 + "%" }} />}
                </div>
              ))}
            </div>
            <div className="absolute inset-x-3 top-7 flex items-center gap-2 text-white">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-[#D4B06A] text-sm font-black text-[#5A1A2B]">G</span>
              <div className="leading-tight">
                <p className="text-xs font-bold">geetvastra</p>
                <p className="text-[10px] text-white/70">GeetVastra · Sponsored</p>
              </div>
            </div>
            {/* tap zones */}
            <button className="absolute inset-y-16 left-0 w-1/3" onClick={prev} aria-label="Previous story" />
            <button className="absolute inset-y-16 right-0 w-1/3" onClick={next} aria-label="Next story" />
            <div className="absolute inset-x-0 bottom-0 p-5 text-white">
              <p className="text-[10px] uppercase tracking-[0.25em] text-white/70">{r.line}</p>
              <h3 className="mt-1 text-2xl font-bold">{r.name}</h3>
              <p className="mt-1 text-xs text-white/80">{r.desc}</p>
              <div className="mt-4 flex items-center gap-3">
                <span className="font-bold">{inr(r.price)}</span>
                <button onClick={() => add({ slug: r.slug, name: r.name, line: r.line, price: r.price, color: r.body, border: r.border })} className="btn-pink !py-1.5 !text-xs">
                  Add to cart <span className="knob !h-6 !w-6">+</span>
                </button>
                <a href={"/product/" + r.slug} className="ml-auto text-xs underline underline-offset-4">
                  View details
                </a>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
        <Peek j={i + 1} side="r" />
      </div>
    </motion.div>
  );
}

export function SilkInMotion({ data }: { data: HomeData["reels"] }) {
  const REELS = data.items;
  const [open, setOpen] = useState<number | null>(null);
  const mid = (REELS.length - 1) / 2;
  return (
    <section id="motion" className="relative overflow-hidden bg-white px-[5vw] py-28">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <Heading eyebrow={data.eyebrow} pre={data.pre} word={data.word} sub={data.sub} />
      </div>
      <div className="mt-14 flex justify-center gap-4 [perspective:1400px]">
        {REELS.map((r, i) => {
          const d = i - mid;
          return (
            <motion.button
              key={r.id}
              onClick={() => setOpen(i)}
              initial={{ opacity: 0, y: 60, rotateY: d * -14 }}
              whileInView={{ opacity: 1, y: 0, rotateY: d * -14 }}
              whileHover={{ rotateY: 0, scale: 1.08, z: 40 }}
              viewport={{ once: true }}
              transition={{ delay: Math.abs(d) * 0.08, type: "spring", damping: 18 }}
              className="relative h-[300px] w-[150px] shrink-0 overflow-hidden rounded-2xl text-left shadow-[0_30px_50px_-25px_rgba(0,0,0,0.6)] max-md:last:hidden max-md:[&:nth-child(n+4)]:hidden"
            >
              <ReelArt r={r} i={i} />
              <span className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-white/25 text-[10px] text-white backdrop-blur"><Play size={12} className="fill-white" aria-hidden /></span>
              <div className="absolute bottom-3 left-3 right-3 text-white">
                <p className="text-sm font-bold leading-tight">{r.name}</p>
                <p className="text-[11px] text-white/80">{inr(r.price)}</p>
              </div>
            </motion.button>
          );
        })}
      </div>
      <AnimatePresence>{open !== null && <StoryViewer start={open} onClose={() => setOpen(null)} REELS={REELS} />}</AnimatePresence>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* The Bridal Collection — arched cards on an arc                       */
/* ------------------------------------------------------------------ */
export function Bridal({ data }: { data: HomeData["bridal"] }) {
  const BRIDAL = data.items;
  const [a, setA] = useState(0);
  const [hover, setHover] = useState(false);
  const n = BRIDAL.length;
  const { add } = useCart();

  useEffect(() => {
    if (hover) return;
    const t = setInterval(() => setA((v) => (v + 1) % n), 3200);
    return () => clearInterval(t);
  }, [hover, n]);

  const cur = BRIDAL[a] ?? BRIDAL[0];
  if (!cur) return null;
  return (
    <section id="bridal" className="relative overflow-hidden bg-[#FAF6EF] px-[5vw] py-28">
      <Heading eyebrow={data.eyebrow} pre={data.pre} word={data.word} sub={data.sub} center />
      <div className="relative mx-auto mt-12 h-[400px] max-w-6xl" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
        {BRIDAL.map((b, i) => {
          let d = i - a;
          if (d > n / 2) d -= n;
          if (d < -n / 2) d += n;
          const ad = Math.abs(d);
          return (
            <motion.button
              key={b.id}
              onClick={() => setA(i)}
              animate={{ x: d * 165, y: d * d * 16, rotate: d * 7, scale: 1 - ad * 0.12, opacity: ad > 3 ? 0 : 1 - ad * 0.17 }}
              transition={{ type: "spring", damping: 24, stiffness: 140 }}
              className="absolute left-1/2 top-0 -ml-[105px] h-[320px] w-[210px] overflow-hidden shadow-[0_30px_50px_-25px_rgba(0,0,0,0.5)]"
              style={{ borderRadius: "999px 999px 22px 22px", zIndex: 10 - ad, background: b.bg, filter: ad ? `saturate(${1 - ad * 0.15})` : undefined }}
              aria-label={b.name}
            >
              <Scene k={b.image ?? "bridal-" + b.id} alt={b.name + " wedding suit"} sizes="220px">
                <div className="absolute inset-x-0 top-0 h-[55%] bg-gradient-to-b from-white/40 to-transparent" />
                <div className="absolute inset-x-0 bottom-[-8%] flex h-[100%] justify-center">
                  <ModelFigure silk={b} skin={SKIN[i % SKIN.length]} flip={i % 2 === 0} className="h-full" />
                </div>
              </Scene>
              {ad > 0 && <div className="absolute inset-0 bg-white/20" />}
            </motion.button>
          );
        })}
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={cur.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="-mt-4 text-center">
          <h3 className="text-2xl font-semibold">{cur.name}</h3>
          <p className="text-sm text-[#A2918B]">
            {cur.line} · {inr(cur.price)}
          </p>
        </motion.div>
      </AnimatePresence>
      <div className="mt-5 flex flex-col items-center gap-4">
        <button className="btn-pink" onClick={() => add({ slug: cur.slug, name: cur.name, line: "Bridal · " + cur.line, price: cur.price, color: cur.body, border: cur.border })}>
          {data.cta} <span className="knob"><ArrowRight size={15} strokeWidth={2.5} /></span>
        </button>
        <div className="flex gap-1.5">
          {BRIDAL.map((b, i) => (
            <button key={b.id} onClick={() => setA(i)} className={"h-1.5 rounded-full transition-all " + (i === a ? "w-6 bg-[#5A1A2B]" : "w-1.5 bg-black/20")} aria-label={b.name} />
          ))}
        </div>
      </div>
    </section>
  );
}
