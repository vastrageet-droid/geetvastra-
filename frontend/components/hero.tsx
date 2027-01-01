"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Image, { getImageProps } from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { HomeData } from "@/lib/home-types";

type Slide = HomeData["hero"]["slides"][number];
const local = (u: string) => u.startsWith("/uploads/");
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Wide photo on desktop, upright one on phones; the browser fetches only the one it needs. */
function Photo({ s, first }: { s: Slide; first: boolean }) {
  const wide = getImageProps({ src: s.image, alt: "", width: 2400, height: 1500, sizes: "100vw", unoptimized: local(s.image) }).props;
  const tall = s.mobile ? getImageProps({ src: s.mobile, alt: "", width: 1080, height: 1700, sizes: "100vw", unoptimized: local(s.mobile) }).props : null;
  return (
    <picture>
      {tall && <source media="(max-width: 767px)" srcSet={tall.srcSet ?? tall.src} sizes="100vw" />}
      <img src={wide.src} srcSet={wide.srcSet} sizes="100vw" alt="" decoding="async" loading={first ? "eager" : "lazy"} fetchPriority={first ? "high" : "low"} className="h-full w-full object-cover" />
    </picture>
  );
}

/* ------------------------------------------------------------------ */
/* A dupatta is drawn across the screen and the next photo is behind it */
/* ------------------------------------------------------------------ */
const ROWS = 26;
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/** The cloth's edge at progress `p`, as [x, y] percentages from top to bottom. `x` is where it hangs, `dir` mirrors it. */
function edge(x: number, p: number, dir: number, sway: number) {
  return Array.from({ length: ROWS + 1 }, (_, i) => {
    const y = i / ROWS;
    const wave = sway * (Math.sin(y * 4.2 + p * 5) + 0.45 * Math.sin(y * 9.5 - p * 4)) + (y - 0.5) * 7;
    const at = x + wave;
    return [dir === 1 ? at : 100 - at, y * 100] as const;
  });
}
const poly = (pts: (readonly [number, number])[]) => `polygon(${pts.map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`).join(",")})`;

export function Hero({ data }: { data: HomeData["hero"] }) {
  const slides = data.slides;
  const n = slides.length;
  const [at, setAt] = useState(0);
  const [move, setMove] = useState<{ from: number; dir: 1 | -1 } | null>(null);
  const [auto, setAuto] = useState(false);
  const [held, setHeld] = useState(false);
  const [seen, setSeen] = useState(true);
  const box = useRef<HTMLElement>(null);
  const layers = useRef<(HTMLDivElement | null)[]>([]);
  const veil = useRef<HTMLDivElement>(null);
  const trim = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    setAuto(!still());
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.3 });
    io.observe(box.current!);
    return () => io.disconnect();
  }, []);

  const go = useCallback(
    (to: number, dir: 1 | -1) => {
      const next = (to + n) % n;
      if (next === at || move) return;
      if (!still()) setMove({ from: at, dir });
      setAt(next);
    },
    [at, move, n],
  );

  useEffect(() => {
    if (!move) return;
    const { dir, from } = move;
    const next = layers.current[at]!;
    const prev = layers.current[from]!;
    const narrow = innerWidth < 768;
    const band = narrow ? 62 : 34;
    const sway = narrow ? 5 : 3;
    const long = narrow ? 850 : 1000;
    let start = 0;
    let raf = 0;
    const clear = () => {
      next.style.cssText = prev.style.cssText = "";
    };
    const frame = (now: number) => {
      start ||= now;
      const t = Math.min((now - start) / long, 1);
      const p = ease(t);
      const x = 112 - p * (124 + band); // front edge, from off one side to off the other
      const front = edge(x, p, dir, sway);
      const back = edge(x + band, p + 0.5, dir, sway);
      const mid = edge(x + band / 2, p + 0.25, dir, sway);
      const far = dir === 1 ? 130 : -30;
      next.style.clipPath = poly([...mid, [far, 100], [far, 0]]);
      next.style.transform = `translate3d(${dir * 9 * (1 - p)}%,0,0) scale(${1.2 - 0.2 * p})`;
      prev.style.transform = `translate3d(${-dir * 5 * p}%,0,0) scale(1.0001)`;
      veil.current!.style.clipPath = poly([...front, ...back.reverse()]);
      veil.current!.style.backgroundPositionX = `${(dir * x * innerWidth) / 100}px`;
      trim.current!.style.clipPath = poly([...edge(x - 0.5, p, dir, sway), ...edge(x + band + 0.5, p + 0.5, dir, sway).reverse()]);
      if (t < 1) raf = requestAnimationFrame(frame);
      else {
        clear();
        setMove(null);
      }
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      clear();
    };
    // `at` changes together with `move`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [move]);

  const s = slides[at];
  const running = auto && seen && !held && !move;
  const round = "grid h-11 w-11 place-items-center rounded-full border border-white/50 transition-colors hover:bg-white hover:text-wine";
  return (
    <section
      ref={box}
      id="home"
      data-testid="hero"
      aria-roledescription="carousel"
      aria-label="Collections"
      className="relative h-[calc(100svh-36px)] min-h-[540px] touch-pan-y overflow-hidden bg-wine-deep text-white"
      onFocus={(e) => e.target.matches(":focus-visible") && setHeld(true)}
      onBlur={() => setHeld(false)}
      onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
      onTouchEnd={(e) => {
        const a = touch.current;
        touch.current = null;
        if (!a) return;
        const dx = e.changedTouches[0].clientX - a.x;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.changedTouches[0].clientY - a.y)) go(at + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
      }}
    >
      {slides.map((x, i) => (
        <div
          key={x.key}
          ref={(el) => {
            layers.current[i] = el;
          }}
          className={"absolute inset-0 " + (i === at ? "z-[2]" : i === move?.from ? "z-[1]" : "opacity-0")}
        >
          <Photo s={x} first={i === 0} />
        </div>
      ))}
      <div className={"absolute inset-0 z-[3] " + (move ? "" : "hidden")} aria-hidden>
        <div ref={trim} className="absolute inset-0 bg-[#c9798b] [clip-path:inset(0_0_0_100%)]" />
        <div ref={veil} className="veil absolute inset-0 [clip-path:inset(0_0_0_100%)]" />
      </div>
      <div className="pointer-events-none absolute inset-0 z-[4] bg-[linear-gradient(to_top,rgb(30_10_15/0.8),rgb(30_10_15/0.25)_42%,transparent_62%,rgb(30_10_15/0.2)_84%,rgb(30_10_15/0.62))]" />

      <div className="absolute inset-x-0 bottom-0 z-[5] flex flex-col gap-8 px-5 pb-8 md:flex-row md:items-end md:justify-between md:px-10 md:pb-12">
        <div key={at} className="max-w-[36rem]" aria-live={running ? "off" : "polite"}>
          <h1 className="look-text text-[2.35rem] leading-[1.08] md:text-[3.75rem]">{s.title}</h1>
          {s.sub && (
            <p className="look-text mt-4 max-w-md text-white/90" style={{ animationDelay: "0.12s" }}>
              {s.sub}
            </p>
          )}
          {s.ctaLabel && (
            <Link href={s.ctaHref || "/shop"} className="look-text mt-7 inline-flex min-h-12 items-center bg-white px-8 font-medium text-wine transition-colors hover:bg-mist" style={{ animationDelay: "0.22s" }}>
              {s.ctaLabel}
            </Link>
          )}
        </div>

        {n > 1 && (
          <div className="flex items-end gap-5">
            <ul className="flex flex-1 gap-2 md:gap-3">
              {slides.map((x, i) => (
                <li key={x.key} className="flex-1 md:flex-none">
                  <button type="button" onClick={() => go(i, i > at ? 1 : -1)} aria-label={`Show slide ${i + 1}: ${x.title}`} aria-current={i === at} className="group block w-full py-2 md:w-[76px] md:py-0">
                    <span className={"relative mb-2 hidden h-[96px] overflow-hidden transition-opacity duration-500 md:block " + (i === at ? "" : "opacity-60 group-hover:opacity-100")}>
                      <Image src={x.mobile || x.image} alt="" fill sizes="76px" unoptimized={local(x.mobile || x.image)} className="object-cover" />
                    </span>
                    <span className="relative block h-[2px] overflow-hidden bg-white/35">
                      {i === at && <span onAnimationEnd={() => auto && go(at + 1, 1)} className={"absolute inset-0 origin-left bg-white " + (auto ? "look-bar" : "")} style={{ animationDuration: "3.5s", animationPlayState: running ? "running" : "paused" }} />}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <button type="button" className={round + " max-md:hidden"} onClick={() => go(at - 1, -1)} aria-label="Previous slide">
                <ChevronLeft size={18} strokeWidth={1.5} aria-hidden />
              </button>
              <button type="button" className={round + " max-md:hidden"} onClick={() => go(at + 1, 1)} aria-label="Next slide">
                <ChevronRight size={18} strokeWidth={1.5} aria-hidden />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
