"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { inr } from "@/lib/data";
import { wallOf } from "@gv/shared/photos";
import type { HomeData } from "@/lib/home-types";

const local = (u: string) => u.startsWith("/uploads/");
const title = (h: { pre: string; word: string }) => [h.pre, h.word].filter(Boolean).join(" ");
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ------------------------------------------------------------------ */
/* Model slider: each photo folds into the next like the pleats of a    */
/* salwar. Next turns from the right, previous from the left.           */
/* ------------------------------------------------------------------ */
const PLEATS = 8;
const STAGE = "(max-width: 767px) 160vw, 75vw";
const FIT = "object-cover object-[var(--x)_20%] ";
const stand = (u: string) => ({ "--x": `${wallOf(u).x}%` }) as React.CSSProperties;

function Pleats({ from, to, dir }: { from: string; to: string; dir: 1 | -1 }) {
  return (
    <div className="absolute inset-0 flex" aria-hidden>
      {Array.from({ length: PLEATS }, (_, i) => (
        <span key={i} className="pleat" style={{ "--turn": `${-180 * dir}deg`, "--wait": `${(dir === 1 ? PLEATS - 1 - i : i) * 50}ms` } as React.CSSProperties}>
          <span className="pleat-turn">
            {[from, to].map((src, side) => (
              <span key={side} className={side ? "pleat-face pleat-back" : "pleat-face"}>
                <span className="absolute inset-y-0" style={{ width: `${PLEATS * 100}%`, left: `${-i * 100}%` }}>
                  <Image src={src} alt="" fill sizes={STAGE} loading="eager" decoding="sync" unoptimized={local(src)} style={stand(src)} className={FIT} />
                </span>
              </span>
            ))}
          </span>
        </span>
      ))}
    </div>
  );
}

export function ModelSlider({ data }: { data: HomeData["models"] }) {
  const items = data.items;
  const n = items.length;
  const [at, setAt] = useState(0);
  const [turn, setTurn] = useState<{ from: number; dir: 1 | -1; id: number } | null>(null);
  const [auto, setAuto] = useState(false);
  const [held, setHeld] = useState(false);
  const [seen, setSeen] = useState(false);
  const box = useRef<HTMLElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    setAuto(!still());
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.35 });
    io.observe(box.current!);
    return () => io.disconnect();
  }, []);

  const go = useCallback(
    (to: number, dir: 1 | -1) => {
      const next = (to + n) % n;
      if (next === at) return;
      if (!still()) setTurn((t) => ({ from: at, dir, id: (t?.id ?? 0) + 1 }));
      setAt(next);
    },
    [at, n],
  );
  // The flat photo takes over once the last pleat has turned.
  useEffect(() => {
    if (!turn) return;
    const t = setTimeout(() => setTurn(null), 700 + (PLEATS - 1) * 50 + 60);
    return () => clearTimeout(t);
  }, [turn]);

  const it = items[at];
  const running = auto && seen && !held;
  const wall = wallOf(it.image);
  const round = "grid h-12 w-12 place-items-center rounded-full border border-current/35 transition-colors " + (wall.dark ? "hover:bg-white hover:text-wine" : "hover:bg-wine hover:text-white");
  return (
    <section
      ref={box}
      data-testid="model-slider"
      aria-roledescription="carousel"
      aria-label={title(data)}
      onFocus={(e) => e.target.matches(":focus-visible") && setHeld(true)}
      onBlur={() => setHeld(false)}
      className={"relative overflow-hidden transition-colors duration-[900ms] md:h-[92vh] md:max-h-[900px] md:min-h-[620px] " + (wall.dark ? "text-white" : "text-wine-deep")}
      style={{ backgroundColor: wall.tone }}
    >
      <div
        data-testid="model-stage"
        className={"relative h-[62svh] touch-pan-y overflow-hidden md:absolute md:inset-y-0 md:right-0 md:h-auto md:w-[74%] " + (wall.blend ? "wall-blend" : "")}
        onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
        onTouchEnd={(e) => {
          const s = touch.current;
          touch.current = null;
          if (!s) return;
          const dx = e.changedTouches[0].clientX - s.x;
          if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.changedTouches[0].clientY - s.y)) go(at + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
        }}
      >
        {items.map((x, i) => (
          <Image
            key={x.key}
            src={x.image}
            alt={i === at ? [x.title, x.caption].filter(Boolean).join(". ") : ""}
            aria-hidden={i !== at}
            fill
            sizes={STAGE}
            unoptimized={local(x.image)}
            style={stand(x.image)}
            className={FIT + (i === at && !turn ? "opacity-100" : "opacity-0")}
          />
        ))}
        {turn && <Pleats key={turn.id} from={items[turn.from].image} to={it.image} dir={turn.dir} />}
      </div>

      <div className="relative z-10 flex flex-col px-5 pb-10 pt-6 md:h-full md:w-[38%] md:justify-between md:px-10 md:py-14">
        <div className="max-md:order-2 max-md:hidden">
          <h2 className="text-[1.5rem]">{title(data)}</h2>
          {data.sub && <p className="mt-1 max-w-xs">{data.sub}</p>}
        </div>
        <div>
          <h2 className="mb-3 md:hidden" aria-hidden>
            {title(data)}
          </h2>
          <div className="min-h-[8.5rem]" aria-live={running ? "off" : "polite"}>
            <div key={at} className="look-text">
              <p className="font-display text-[2.6rem] leading-[1.02] md:text-[4.6rem]">{it.title}</p>
              {it.caption && <p className="mt-4 max-w-xs">{it.caption}</p>}
              {it.product && (
                <Link href={`/product/${it.product.slug}`} className="link mt-3 inline-block font-medium">
                  {it.product.name}, {inr(it.product.price)}
                </Link>
              )}
            </div>
          </div>
          {n > 1 && (
            <>
              <div className="mt-6 flex max-w-sm gap-1.5">
                {items.map((x, i) => (
                  <button key={x.key} type="button" onClick={() => go(i, i > at ? 1 : -1)} aria-label={`Show ${x.title}`} aria-current={i === at} className="flex h-6 flex-1 items-center">
                    <span className="relative block h-[2px] w-full overflow-hidden bg-current/25">
                      {i === at && (
                        <span
                          key={at}
                          onAnimationEnd={() => auto && go(at + 1, 1)}
                          className={"absolute inset-0 origin-left bg-current " + (auto ? "look-bar" : "")}
                          style={{ animationPlayState: running && !turn ? "running" : "paused" }}
                        />
                      )}
                    </span>
                  </button>
                ))}
              </div>
              <div className="mt-4 flex items-center gap-2">
                <button type="button" className={round} onClick={() => go(at - 1, -1)} aria-label="Previous look">
                  <ChevronLeft size={20} strokeWidth={1.5} aria-hidden />
                </button>
                <button type="button" className={round} onClick={() => go(at + 1, 1)} aria-label="Next look">
                  <ChevronRight size={20} strokeWidth={1.5} aria-hidden />
                </button>
                <span className="ml-auto tabular-nums md:ml-3">
                  {at + 1} of {n}
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Close look: pick a detail and the photo moves in on it               */
/* ------------------------------------------------------------------ */
export function CloseLook({ data }: { data: HomeData["details"] }) {
  const [at, setAt] = useState<number | null>(null);
  const [origin, setOrigin] = useState("50% 50%");
  const pick = (i: number) => {
    if (i === at) return setAt(null);
    const p = data.points[i];
    setOrigin(`${p.x}% ${p.y}%`);
    setAt(i);
  };
  return (
    <section data-testid="close-look" className="grid items-center gap-x-5 gap-y-8 px-5 md:grid-cols-12 md:px-10">
      <div className="relative aspect-[4/5] overflow-hidden bg-mist md:order-2 md:col-span-6 md:col-start-7">
        <div className="absolute inset-0 transition-[scale,transform-origin] duration-[1100ms] ease-cloth" style={{ transformOrigin: origin, scale: at === null ? 1 : 1.9 }}>
          <Image src={data.image} alt={title(data)} fill sizes="(max-width: 767px) 200vw, 90vw" unoptimized={local(data.image)} className="object-cover" />
        </div>
        {data.points.map((p, i) => (
          <button
            key={p.key}
            type="button"
            onClick={() => pick(i)}
            tabIndex={-1}
            aria-hidden
            className={"look-dot transition-opacity duration-300 " + (at === null ? "" : "pointer-events-none opacity-0")}
            style={{ left: `${p.x}%`, top: `${p.y}%` }}
          />
        ))}
        {at !== null && (
          <button type="button" onClick={() => setAt(null)} className="absolute bottom-4 right-4 inline-flex min-h-11 items-center gap-2 bg-white px-4 text-sm font-medium text-wine">
            <X size={16} aria-hidden /> Full view
          </button>
        )}
      </div>
      <div className="md:order-1 md:col-span-5">
        <h2 className="text-[2rem] md:text-[2.75rem]">{title(data)}</h2>
        {data.sub && <p className="mt-2 max-w-md text-soft">{data.sub}</p>}
        <ul className="mt-8 border-b border-line">
          {data.points.map((p, i) => (
            <li key={p.key} className="border-t border-line">
              <button type="button" onClick={() => pick(i)} aria-expanded={i === at} className={"block w-full py-4 text-left font-display text-[1.45rem] leading-tight transition-colors md:text-[1.75rem] " + (i === at ? "text-wine" : "hover:text-wine")}>
                {p.title}
              </button>
              {p.text && (
                <div className={"grid transition-[grid-template-rows] duration-500 ease-cloth " + (i === at ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
                  <p className="overflow-hidden text-soft" aria-hidden={i !== at}>
                    <span className="block max-w-md pb-5">{p.text}</span>
                  </p>
                </div>
              )}
            </li>
          ))}
        </ul>
        {data.product && (
          <Link href={`/product/${data.product.slug}`} className="link mt-7 inline-block font-medium text-wine">
            {data.product.name}, {inr(data.product.price)}
          </Link>
        )}
      </div>
    </section>
  );
}
