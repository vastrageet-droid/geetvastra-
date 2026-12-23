"use client";

import { motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "framer-motion";
import { ArrowRight, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export type FrameHeroText = {
  eyebrow: string;
  title: string;
  highlight: string;
  cta1Label: string;
  cta1Href: string;
  cta2Label: string;
  cta2Href: string;
  aside: string;
  asideSub: string;
};

/** hd = full 1920x1080 frames; mp = 810x1080 native-pixel centre crop for phones held upright. */
/** Bump FRAMES_V after re-encoding: frames are cached for 30 days as immutable. */
const FRAMES_V = 2;
const src = (set: "hd" | "mp", i: number) => `/frames/${set}/f${String(i).padStart(3, "0")}.webp?v=${FRAMES_V}`;

/**
 * Scroll-driven film for the top of the homepage. The frames are drawn on a canvas while the
 * section is pinned. The section is short (about 1.6 screens of scrolling), so the film plays
 * quickly and the rest of the page scrolls normally. Frame 1 shows instantly; the rest stream
 * in coarse-to-fine, so scrubbing works before everything has loaded.
 */
export function FrameHero({ count, text }: { count: number; text: FrameHeroText }) {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const imgs = useRef<(HTMLImageElement | null)[]>([]);
  const current = useRef(0);
  const [ready, setReady] = useState(false);
  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end end"] });

  // nearest frame that has loaded (so scrubbing never shows a blank)
  const draw = (want: number) => {
    const c = canvas.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    let i = want;
    for (let d = 0; d < count; d++) {
      const a = imgs.current[want - d];
      const b = imgs.current[want + d];
      if (a?.complete && a.naturalWidth) {
        i = want - d;
        break;
      }
      if (b?.complete && b.naturalWidth) {
        i = want + d;
        break;
      }
    }
    const img = imgs.current[i];
    if (!img?.naturalWidth) return;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    // object-fit: cover
    const s = Math.max(c.width / img.naturalWidth, c.height / img.naturalHeight);
    const w = img.naturalWidth * s;
    const h = img.naturalHeight * s;
    ctx.drawImage(img, (c.width - w) / 2, (c.height - h) / 2, w, h);
  };

  useEffect(() => {
    const set: "hd" | "mp" = window.innerWidth < 768 || window.innerWidth < window.innerHeight * 0.9 ? "mp" : "hd";
    const c = canvas.current!;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      c.width = Math.round(c.clientWidth * dpr);
      c.height = Math.round(c.clientHeight * dpr);
      draw(current.current);
    };
    resize();
    window.addEventListener("resize", resize);

    // load order: frame 1, then every 16th, 8th, 4th, 2nd, then the rest
    const order: number[] = [];
    const seen = new Set<number>();
    for (const step of [count, 16, 8, 4, 2, 1]) for (let i = 0; i < count; i += step) if (!seen.has(i)) (seen.add(i), order.push(i));
    imgs.current = new Array(count).fill(null);
    let cancelled = false;
    let next = 0;
    // the brand loader waits for frame 1 plus the first coarse pass (every 16th frame)
    const COARSE = Math.min(order.length, 1 + Math.ceil(count / 16));
    let coarse = 0;
    const report = (k: number) => {
      if (k >= COARSE) return;
      coarse++;
      window.__gvFrames = coarse / COARSE;
      window.dispatchEvent(new CustomEvent("gv:frames", { detail: coarse / COARSE }));
    };
    const loadOne = () => {
      if (cancelled || next >= order.length) return;
      const k = next;
      const i = order[next++];
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        if (cancelled) return;
        report(k);
        if (i === 0) {
          setReady(true);
          draw(current.current);
        } else if (Math.abs(i - current.current) < 3) draw(current.current);
        loadOne();
      };
      img.onerror = () => {
        report(k);
        loadOne();
      };
      img.src = src(set, i + 1);
      imgs.current[i] = img;
    };
    // a few parallel lanes; frame 1 goes first
    loadOne();
    const lanes = setTimeout(() => {
      for (let k = 0; k < 5; k++) loadOne();
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(lanes);
      window.removeEventListener("resize", resize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);

  useMotionValueEvent(scrollYProgress, "change", (p) => {
    const i = Math.min(count - 1, Math.max(0, Math.round(p * (count - 1))));
    if (i === current.current) return;
    current.current = i;
    requestAnimationFrame(() => draw(i));
  });

  // text beats along the film
  const beat1 = useTransform(scrollYProgress, [0, 0.22, 0.3], [1, 1, 0]);
  const beat1y = useTransform(scrollYProgress, [0, 0.3], [0, -60]);
  const beat2 = useTransform(scrollYProgress, [0.3, 0.4, 0.58, 0.66], [0, 1, 1, 0]);
  const beat3 = useTransform(scrollYProgress, [0.7, 0.82, 1], [0, 1, 1]);
  const hint = useTransform(scrollYProgress, [0, 0.06], [1, 0]);

  return (
    <section ref={section} id="home" className="relative h-[260vh] bg-[#1A0D08]" data-testid="frame-hero" aria-label="GeetVastra film">
      <div className="sticky top-0 h-screen w-full overflow-hidden">
        {/* first frame as a normal image: visible instantly, before any JavaScript */}
        <picture>
          <source media="(max-width: 767px), (max-aspect-ratio: 9/10)" srcSet={src("mp", 1)} />
          <img src={src("hd", 1)} alt="" fetchPriority="high" className={"absolute inset-0 h-full w-full object-cover transition-opacity duration-300 " + (ready ? "opacity-0" : "opacity-100")} />
        </picture>
        <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-hidden data-testid="frame-canvas" />
        {/* shade on the left for the text, the model stays clear */}
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(26,13,8,0.78)_0%,rgba(26,13,8,0.45)_38%,rgba(26,13,8,0)_62%)]" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/55 to-transparent" />

        <Beat o={beat1} y={beat1y}>
          {text.eyebrow && <p className="eyebrow !text-[#EBDDBF]">{text.eyebrow}</p>}
          <h1 className="mt-3 text-5xl font-extrabold leading-[1.02] text-white md:text-7xl">
            {text.title} <span className="grad-gold">{text.highlight}</span>
          </h1>
          <div className="mt-7 flex flex-wrap gap-3">
            {text.cta1Label && (
              <a href={text.cta1Href || "/shop"} className="btn-gold">
                {text.cta1Label}{" "}
                <span className="knob">
                  <ArrowRight size={15} strokeWidth={2.5} />
                </span>
              </a>
            )}
            {text.cta2Label && (
              <a href={text.cta2Href || "/appointments"} className="rounded-full border border-white/40 px-5 py-2.5 text-sm font-semibold text-white backdrop-blur hover:bg-white/10">
                {text.cta2Label}
              </a>
            )}
          </div>
        </Beat>

        <Beat o={beat2}>
          <p className="eyebrow !text-[#EBDDBF]">The GeetVastra atelier</p>
          <p className="mt-3 text-4xl font-extrabold leading-tight text-white md:text-6xl">{text.aside || "Stitched to order, embroidered by hand."}</p>
          {text.asideSub && <p className="mt-4 max-w-md text-base text-white/80">{text.asideSub}</p>}
        </Beat>

        <Beat o={beat3}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/wordmark-dark.png" width={619} height={167} alt="गीत वस्त्र" lang="hi" className="h-12 w-auto md:h-16" />
          <p className="mt-2 text-4xl font-extrabold leading-tight text-white md:text-6xl">
            Made for <span className="grad-gold">your</span> moment.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href="/shop" className="btn-gold">
              Explore the collection{" "}
              <span className="knob">
                <ArrowRight size={15} strokeWidth={2.5} />
              </span>
            </a>
            <a href="/appointments" className="rounded-full border border-white/40 px-5 py-2.5 text-sm font-semibold text-white backdrop-blur hover:bg-white/10">
              Book a styling call
            </a>
          </div>
        </Beat>

        <motion.div style={{ opacity: hint }} className="pointer-events-none absolute bottom-16 left-1/2 hidden -translate-x-1/2 md:flex flex-col items-center gap-1 text-xs font-semibold uppercase tracking-[0.3em] text-white/80">
          Scroll
          <motion.span animate={{ y: [0, 6, 0] }} transition={{ repeat: Infinity, duration: 1.4 }}>
            <ChevronDown size={18} aria-hidden />
          </motion.span>
        </motion.div>
      </div>
    </section>
  );
}

function Beat({ o, y, children }: { o: MotionValue<number>; y?: MotionValue<number>; children: React.ReactNode }) {
  // only the visible text block takes clicks
  const pe = useTransform(o, (v) => (v > 0.5 ? "auto" : "none"));
  const vis = useTransform(o, (v) => (v < 0.01 ? "hidden" : "visible"));
  return (
    <motion.div style={{ opacity: o, y, pointerEvents: pe, visibility: vis }} className="absolute bottom-[14vh] left-[5vw] max-w-xl md:bottom-[18vh]">
      {children}
    </motion.div>
  );
}
