"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { AnimatePresence, LayoutGroup, motion, useMotionValue, useSpring, useTransform, type MotionValue } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { GarmentArt, ModelFigure } from "./art";
import { useCart } from "./cart";
import { inr, RACK_FILTERS, type GarmentKind } from "@/lib/data";
import type { HLook, HomeData } from "@/lib/home-types";

export function Heading({ pre, word, sub, center = false, eyebrow }: { pre: string; word: string; sub?: string; center?: boolean; eyebrow?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.7 }}
      className={center ? "text-center" : ""}
    >
      {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
      <h2 className="text-4xl font-extrabold tracking-tight text-[#2B1018] md:text-6xl">
        {pre} <span className="grad">{word}</span>
      </h2>
      {sub && <p className={"mt-3 max-w-md text-sm text-[#6E5C57] " + (center ? "mx-auto" : "")}>{sub}</p>}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Try the Look                                                         */
/* ------------------------------------------------------------------ */
export function TryTheLook({ data }: { data: HomeData["look"] }) {
  const LOOKS = data.looks;
  const [sel, setSel] = useState<HLook | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [picked, setPicked] = useState<boolean[]>([]);
  const { addMany } = useCart();

  useEffect(() => {
    if (sel) setPicked(sel.pieces.map(() => true));
  }, [sel]);

  const total = sel ? sel.pieces.reduce((s, p, i) => s + (picked[i] ? p.price : 0), 0) : 0;
  const idx = sel ? LOOKS.findIndex((l) => l.id === sel.id) : -1;

  return (
    <section id="look" className="relative overflow-hidden bg-[#FAF6EF] px-[5vw] pb-24 pt-28">
      {/* thumbnail strip */}
      <div className="mb-14 flex justify-end gap-3 overflow-hidden">
        {LOOKS.slice(0, 6).map((l, i) => (
          <motion.button
            key={l.id}
            onClick={() => setSel(l)}
            initial={{ opacity: 0, y: -40, rotate: -6 }}
            whileInView={{ opacity: 1, y: 0, rotate: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.08, type: "spring", damping: 14 }}
            whileHover={{ y: -6 }}
            className="h-24 w-16 shrink-0 overflow-hidden rounded-xl bg-white shadow-md md:h-28 md:w-20"
          >
            <ModelFigure photo={l.image ?? "look-" + l.id} silk={l.silk} blouse={l.blouse} skin={l.skin} className="-mt-1 h-[160%] w-full" />
          </motion.button>
        ))}
      </div>

      <Heading eyebrow={data.eyebrow} pre={data.pre} word={data.word} sub={data.sub} />

      <LayoutGroup>
        <div className="relative mt-10 min-h-[540px]">
          <AnimatePresence mode="popLayout">
            {!sel ? (
              <motion.div key="row" className="no-scrollbar flex items-end gap-2 overflow-x-auto pb-4" exit={{ opacity: 0 }}>
                {LOOKS.map((l, i) => (
                  <motion.button
                    key={l.id}
                    layoutId={"look-" + l.id}
                    onClick={() => setSel(l)}
                    initial={{ opacity: 0, x: 80 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: i * 0.06, type: "spring", damping: 20 }}
                    whileHover={{ y: -12 }}
                    className="group relative h-[500px] w-[190px] shrink-0"
                  >
                    <ModelFigure photo={l.image ?? "look-" + l.id} silk={l.silk} blouse={l.blouse} skin={l.skin} flip={i % 2 === 1} className="h-full w-full" />
                    <span className="absolute bottom-0 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-white px-3 py-1 text-xs font-semibold opacity-0 shadow transition-opacity group-hover:opacity-100">
                      {l.name}
                    </span>
                  </motion.button>
                ))}
              </motion.div>
            ) : (
              <motion.div key="detail" className="grid items-start gap-8 md:grid-cols-[200px_1fr_340px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }}>
                  <p className="eyebrow">Look {String(idx + 1).padStart(2, "0")}</p>
                  <p className="mt-1 text-xl font-bold">{sel.name}</p>
                  <button onClick={() => setSel(null)} className="mt-6 text-sm font-semibold text-[#5A1A2B] hover:underline">
                    <ArrowLeft size={14} className="inline-block -mt-0.5" aria-hidden /> All looks
                  </button>
                  <div className="mt-6 flex gap-2">
                    <button onClick={() => setSel(LOOKS[(idx + LOOKS.length - 1) % LOOKS.length])} className="grid h-10 w-10 place-items-center rounded-full border border-black/15 hover:bg-white"><ArrowLeft size={18} aria-hidden /></button>
                    <button onClick={() => setSel(LOOKS[(idx + 1) % LOOKS.length])} className="grid h-10 w-10 place-items-center rounded-full border border-black/15 hover:bg-white"><ArrowRight size={18} aria-hidden /></button>
                  </div>
                </motion.div>

                <motion.div layoutId={"look-" + sel.id} className="relative mx-auto h-[540px] w-[210px]">
                  <ModelFigure photo={sel.image ?? "look-" + sel.id} silk={sel.silk} blouse={sel.blouse} skin={sel.skin} className="h-full w-full" sway />
                  {sel.pieces.map((p, i) => (
                    <motion.button
                      key={i}
                      initial={{ scale: 0 }}
                      animate={{ scale: hover === i ? 1.35 : 1 }}
                      transition={{ delay: hover === null ? 0.4 + i * 0.08 : 0, type: "spring" }}
                      onMouseEnter={() => setHover(i)}
                      onMouseLeave={() => setHover(null)}
                      className="absolute grid h-6 w-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-[10px] font-bold text-[#2B1018] shadow-lg ring-2 ring-white/60"
                      style={{ left: p.x + "%", top: p.y + "%" }}
                    >
                      <span className="absolute inset-0 animate-ping rounded-full bg-white/60" />
                      <span className="relative">{i + 1}</span>
                    </motion.button>
                  ))}
                </motion.div>

                <motion.div initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25 }} className="rounded-3xl bg-white p-5 shadow-[0_20px_60px_-30px_rgba(0,0,0,0.35)]">
                  <p className="eyebrow">The pieces</p>
                  <ul className="mt-3 divide-y divide-black/5">
                    {sel.pieces.map((p, i) => (
                      <li
                        key={i}
                        onMouseEnter={() => setHover(i)}
                        onMouseLeave={() => setHover(null)}
                        className={"flex items-center gap-3 py-2.5 transition-colors " + (hover === i ? "bg-[#F5ECE8]" : "")}
                      >
                        <span className="h-10 w-10 shrink-0 rounded-lg" style={{ background: p.color, boxShadow: "inset 0 -10px 0 rgba(0,0,0,0.12)" }} />
                        <div className="flex-1">
                          <p className="text-sm font-semibold">
                            <span className="mr-1 text-[#A2918B]">{i + 1}.</span>
                            {p.name}
                          </p>
                          <p className="text-xs text-[#A2918B]">{p.kind}</p>
                        </div>
                        <span className="text-sm font-medium">{inr(p.price)}</span>
                        <input
                          type="checkbox"
                          checked={!!picked[i]}
                          onChange={() => setPicked((pk) => pk.map((v, j) => (j === i ? !v : v)))}
                          className="h-4 w-4 accent-[#5A1A2B]"
                          aria-label={"Include " + p.name}
                        />
                      </li>
                    ))}
                  </ul>
                  <div className="mt-4 flex items-center justify-between">
                    <div>
                      <p className="text-xs text-[#A2918B]">Look total</p>
                      <p className="text-xl font-bold">{inr(total)}</p>
                    </div>
                    <button
                      className="btn-pink"
                      disabled={!total}
                      onClick={() =>
                        addMany(
                          sel.pieces
                            .filter((_, i) => picked[i])
                            .map((p) => ({ slug: p.slug, name: p.name, line: sel.name + " look", price: p.price, color: p.color, border: sel.silk.border })),
                          `The ${sel.name} look is in your cart`,
                        )
                      }
                    >
                      Add the look <span className="knob"><ArrowRight size={15} strokeWidth={2.5} /></span>
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </LayoutGroup>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Pick a Silk — fan of tilted cards on an arc                           */
/* ------------------------------------------------------------------ */
const CARD_W = 250;
const GAP = 26;

/** Title size that keeps every word on one line and the title within three lines (Anton is ~0.5em per capital). */
function titleSize(name: string) {
  const words = name.trim().split(/\s+/);
  const longest = Math.max(...words.map((w) => w.length));
  const byWidth = (CARD_W - 40 - 48) / (longest * 0.52);
  const byLines = words.length > 3 ? 30 : 46;
  return Math.round(Math.max(24, Math.min(46, byWidth, byLines)));
}

function SilkCard({ s, i, x, vw }: { s: HomeData["pick"]["items"][number]; i: number; x: MotionValue<number>; vw: number }) {
  const { add } = useCart();
  const dist = useTransform(x, (v) => i * (CARD_W + GAP) + CARD_W / 2 + v - vw / 2);
  const rotate = useTransform(dist, (d) => Math.max(-22, Math.min(22, d / 32)));
  const y = useTransform(dist, (d) => Math.min(170, (d * d) / 4200));
  const scale = useTransform(dist, (d) => 1 - Math.min(0.15, Math.abs(d) / 4000));
  return (
    <motion.div style={{ rotate, y, scale, background: s.card }} className="relative h-[380px] shrink-0 overflow-hidden rounded-[28px] p-5 shadow-[0_30px_50px_-25px_rgba(0,0,0,0.5)]" whileHover={{ scale: 1.04 }}>
      <div
        className="relative z-10 pr-12 font-condensed uppercase leading-[0.98] tracking-[0.01em] text-white [text-shadow:0_2px_10px_rgba(0,0,0,0.18)]"
        style={{ width: CARD_W - 40, fontSize: titleSize(s.name) }}
      >
        {s.name}
      </div>
      <div className="absolute right-4 top-4 z-10 grid h-10 w-10 place-items-center rounded-full border-2 border-white/80 text-[8px] font-bold leading-none text-white">
        SILK
        <br />
        MARK
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex h-[74%] justify-center">
        <ModelFigure photo={s.image ?? "silk-" + s.id} silk={s} skin="#C68B65" className="h-[92%] self-end drop-shadow-xl" />
      </div>
      <div className="absolute bottom-4 left-5 z-10 text-white">
        <p className="text-[10px] uppercase tracking-widest text-white/80">{s.line}</p>
        <p className="font-bold">{inr(s.price)}</p>
      </div>
      <button
        onPointerDownCapture={(e) => e.stopPropagation()}
        onClick={() => add({ slug: s.slug, name: s.name, line: s.line, price: s.price, color: s.body, border: s.border })}
        className="absolute bottom-4 right-4 z-10 grid h-11 w-11 place-items-center rounded-full bg-[#2A0B14] text-xl text-white ring-4 ring-white/30 transition-transform hover:scale-110"
        aria-label={"Add " + s.name}
      >
        +
      </button>
    </motion.div>
  );
}

export function PickASilk({ data }: { data: HomeData["pick"] }) {
  const PICK_SILKS = data.items;
  const wrap = useRef<HTMLDivElement>(null);
  const [vw, setVw] = useState(1200);
  const raw = useMotionValue(0);
  const x = useSpring(raw, { damping: 30, stiffness: 200 });
  const total = PICK_SILKS.length * (CARD_W + GAP) - GAP;

  useEffect(() => {
    const on = () => {
      const w = wrap.current?.clientWidth ?? window.innerWidth;
      setVw(w);
      raw.set(w / 2 - (CARD_W + GAP) * 2.5);
    };
    on();
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, [raw]);

  const min = vw / 2 - total + CARD_W / 2;
  const max = vw / 2 - CARD_W / 2;
  const nudge = (d: number) => raw.set(Math.max(min, Math.min(max, raw.get() + d)));

  return (
    <section id="silk" className="relative overflow-hidden bg-white pb-32 pt-28">
      <div className="flex flex-wrap items-end justify-between gap-6 px-[5vw]">
        <Heading eyebrow={data.eyebrow} pre={data.pre} word={data.word} sub={data.sub} />
        <div className="flex items-center gap-3 text-xs text-[#6E5C57]">
          <span>Drag the fan · {PICK_SILKS.length} silks</span>
          <button onClick={() => nudge(CARD_W + GAP)} className="grid h-10 w-10 place-items-center rounded-full border border-black/15 hover:bg-black/5"><ArrowLeft size={18} aria-hidden /></button>
          <button onClick={() => nudge(-(CARD_W + GAP))} className="grid h-10 w-10 place-items-center rounded-full border border-black/15 hover:bg-black/5"><ArrowRight size={18} aria-hidden /></button>
        </div>
      </div>
      <div ref={wrap} className="mt-14 h-[560px] cursor-grab active:cursor-grabbing" onWheel={(e) => Math.abs(e.deltaX) > Math.abs(e.deltaY) && nudge(-e.deltaX)}>
        <motion.div
          className="flex gap-[26px] pt-6"
          style={{ x, touchAction: "pan-y" }}
          onPan={(_, info) => raw.set(Math.max(min - 60, Math.min(max + 60, raw.get() + info.delta.x)))}
          onPanEnd={() => nudge(0)}
        >
          {PICK_SILKS.map((s, i) => (
            <SilkCard key={s.id} s={s} i={i} x={x} vw={vw} />
          ))}
        </motion.div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* The Rack — garments on a rail                                        */
/* ------------------------------------------------------------------ */
export function TheRack({ data }: { data: HomeData["rack"] }) {
  const RACK = data.items;
  const filters = RACK_FILTERS.filter((f) => f.key === "all" || RACK.some((r) => r.kind === f.key));
  const [filter, setFilter] = useState<(typeof RACK_FILTERS)[number]["key"]>("all");
  const items = useMemo(() => (filter === "all" ? RACK : RACK.filter((r) => r.kind === filter)), [filter, RACK]);
  const [active, setActive] = useState(0);
  const [size, setSize] = useState(0);
  const { add } = useCart();
  const cur = items[Math.max(0, Math.min(active, items.length - 1))];
  const spacing = filter === "all" ? 120 : 165;

  useEffect(() => setActive(Math.floor(items.length / 2)), [items]);
  if (!cur) return null;

  const sizes: string[] = cur.kind === "dupatta" ? [] : ["XS", "S", "M", "L", "XL", "XXL"];

  return (
    <section id="rack" className="relative overflow-hidden bg-[#FAF6EF] px-[5vw] pb-24 pt-28">
      <Heading eyebrow={data.eyebrow} pre={data.pre} word={data.word} center sub={data.sub} />

      <div className="no-scrollbar mt-8 flex justify-center gap-2 overflow-x-auto">
        {filters.map((f) => {
          const n = f.key === "all" ? RACK.length : RACK.filter((r) => r.kind === f.key).length;
          const on = filter === f.key;
          return (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={"relative flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors " + (on ? "text-white" : "bg-white text-[#3F2A2C] hover:bg-black/5")}
            >
              {on && <motion.span layoutId="rack-chip" className="absolute inset-0 rounded-full bg-[#5A1A2B]" />}
              <span className="relative">{f.label}</span>
              <span className={"relative grid h-5 min-w-5 place-items-center rounded-full px-1 text-[10px] " + (on ? "bg-white text-[#5A1A2B]" : "bg-black/5")}>{n}</span>
            </button>
          );
        })}
      </div>

      <div className="relative mx-auto mt-10 h-[440px] max-w-6xl">
        {/* rail */}
        <div className="absolute left-[4%] right-[4%] top-[22px] h-[6px] rounded-full bg-gradient-to-b from-[#D1D5DB] to-[#A2918B] shadow" />
        <div className="absolute left-[4%] top-[14px] h-5 w-5 rounded-full bg-[#A2918B]" />
        <div className="absolute right-[4%] top-[14px] h-5 w-5 rounded-full bg-[#A2918B]" />

        <AnimatePresence mode="popLayout">
          {items.map((it, i) => {
            const d = i - active;
            const on = d === 0;
            return (
              <motion.button
                key={filter + it.id}
                onClick={() => setActive(i)}
                initial={{ x: 900, opacity: 0, rotate: 12 }}
                animate={{
                  x: d * spacing,
                  opacity: Math.abs(d) > 5 ? 0 : on ? 1 : 0.75,
                  scale: on ? 1.22 : 0.88,
                  filter: on ? "blur(0px)" : `blur(${Math.min(4, 1.5 + Math.abs(d) * 0.6)}px)`,
                  rotate: 0,
                }}
                exit={{ x: -900, opacity: 0, rotate: -12, transition: { duration: 0.45 } }}
                transition={{ type: "spring", damping: 22, stiffness: 160, delay: Math.abs(d) * 0.03 }}
                className="absolute left-1/2 top-[4px] -ml-[90px] w-[180px] origin-top"
                style={{ zIndex: 50 - Math.abs(d) }}
                aria-label={it.name}
              >
                <motion.div
                  key={on ? "on" : "off"}
                  animate={on ? { rotate: [0, 6, -4, 2, 0] } : {}}
                  whileHover={!on ? { rotate: [0, 3, -2, 0] } : {}}
                  transition={{ duration: 1.2 }}
                  style={{ transformOrigin: "50% 4%" }}
                >
                  <GarmentArt photo={it.image ?? "rack-" + it.id} kind={(it.kind === "jewellery" ? "dupatta" : it.kind) as GarmentKind} silk={it} className="w-full drop-shadow-xl" />
                </motion.div>
              </motion.button>
            );
          })}
        </AnimatePresence>

        <button onClick={() => setActive((a) => Math.max(0, a - 1))} className="absolute left-0 top-1/2 z-[60] grid h-11 w-11 place-items-center rounded-full border border-black/15 bg-white/80 backdrop-blur hover:bg-white" aria-label="Previous"><ArrowLeft size={18} aria-hidden /></button>
        <button onClick={() => setActive((a) => Math.min(items.length - 1, a + 1))} className="absolute right-0 top-1/2 z-[60] grid h-11 w-11 place-items-center rounded-full border border-black/15 bg-white/80 backdrop-blur hover:bg-white" aria-label="Next"><ArrowRight size={18} aria-hidden /></button>
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={cur.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="mt-4 flex flex-col items-center text-center">
          <p className="text-xs font-bold uppercase tracking-[0.25em]">GeetVastra {cur.name}</p>
          <p className="mt-1 text-xs text-[#A2918B]">{cur.line}</p>
          <div className="mt-3 flex gap-1.5">
            {sizes.map((s, i) => (
              <button key={s} onClick={() => setSize(i)} className={"rounded-full px-3 py-1 text-[11px] font-semibold " + (size === i ? "bg-[#2B1018] text-white" : "bg-white text-[#6E5C57]")}>
                {s}
              </button>
            ))}
          </div>
          <div className="mt-2 flex items-center gap-2">
            {cur.mrp && <span className="text-sm text-[#A2918B] line-through">{inr(cur.mrp)}</span>}
            <span className="text-lg font-bold">{inr(cur.price)}</span>
          </div>
          <button
            className="btn-pink mt-3"
            onClick={() => {
              const v = sizes.length ? "Size " + sizes[size % sizes.length] : null;
              add({ slug: cur.slug, variant: v, name: cur.name, line: cur.line + (v ? ` · ${v}` : ""), price: cur.price, color: cur.body, border: cur.border });
            }}
          >
            Add to cart <span className="knob"><ArrowRight size={15} strokeWidth={2.5} /></span>
          </button>
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
