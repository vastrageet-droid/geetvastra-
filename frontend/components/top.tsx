"use client";

import { ArrowRight, Sparkle } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { FoldTile, hasPhoto, Logo, ModelFigure, Scene } from "./art";
import { PICK_SILKS, RACK, TICKER } from "@/lib/data";
import type { HomeData } from "@/lib/home-types";

/* ------------------------------------------------------------------ */
/* Intro: rippling red silk curtain that lifts with a wavy edge          */
/* ------------------------------------------------------------------ */
export function IntroCurtain() {
  const [show, setShow] = useState(true);
  useEffect(() => {
    document.body.classList.add("locked");
    const t = setTimeout(() => {
      setShow(false);
      document.body.classList.remove("locked");
    }, 3000);
    return () => {
      clearTimeout(t);
      document.body.classList.remove("locked");
    };
  }, []);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="fixed inset-x-0 top-0 z-[100] h-screen"
          initial={{ y: 0 }}
          exit={{ y: "-125%" }}
          transition={{ duration: 1.3, ease: [0.76, 0, 0.24, 1] }}
        >
          <div className="relative h-full w-full overflow-hidden bg-[#9E0B0F]">
            <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="none">
              <defs>
                <pattern id="motif" width="120" height="140" patternUnits="userSpaceOnUse">
                  <path d="M60 18 c22 18 24 46 0 62 c-24 -16 -22 -44 0 -62z" fill="#C49A55" opacity="0.85" />
                  <path d="M60 32 c10 10 10 24 0 32 c-10 -8 -10 -22 0 -32z" fill="#B3121E" />
                  <circle cx="60" cy="48" r="4" fill="#F7D27A" />
                  <path d="M10 110 q14 -22 28 0 q-14 14 -28 0z" fill="#C49A55" opacity="0.7" />
                  <path d="M82 110 q14 -22 28 0 q-14 14 -28 0z" fill="#C49A55" opacity="0.7" />
                  <circle cx="24" cy="12" r="2.5" fill="#D4B06A" />
                  <circle cx="96" cy="12" r="2.5" fill="#D4B06A" />
                  <path d="M0 136 h120" stroke="#C49A55" strokeWidth="3" strokeDasharray="6 6" opacity="0.6" />
                </pattern>
                <filter id="ripple">
                  <feTurbulence type="fractalNoise" baseFrequency="0.004 0.03" numOctaves="2" seed="3">
                    <animate attributeName="baseFrequency" dur="3s" values="0.004 0.03;0.006 0.045;0.004 0.03" repeatCount="indefinite" />
                  </feTurbulence>
                  <feDisplacementMap in="SourceGraphic" scale="40" />
                </filter>
              </defs>
              <rect width="100%" height="100%" fill="url(#motif)" filter="url(#ripple)" />
            </svg>
            {/* vertical folds */}
            <motion.div
              className="absolute inset-0"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(90deg, rgba(0,0,0,0.45) 0px, rgba(0,0,0,0) 60px, rgba(255,120,80,0.25) 110px, rgba(0,0,0,0) 160px, rgba(0,0,0,0.45) 220px)",
                backgroundSize: "220px 100%",
              }}
              animate={{ backgroundPositionX: ["0px", "220px"] }}
              transition={{ duration: 3, ease: "linear", repeat: Infinity }}
            />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,rgba(40,0,0,0.65)_100%)]" />
            <motion.div
              className="absolute inset-0 grid place-items-center"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.3, duration: 0.9 }}
            >
              <div className="rounded-3xl bg-black/25 px-10 py-8 backdrop-blur-sm">
                <Logo variant="stack" className="w-[220px]" />
              </div>
            </motion.div>
          </div>
          {/* wavy bottom edge */}
          <svg className="absolute left-0 top-full h-[90px] w-full" viewBox="0 0 1440 90" preserveAspectRatio="none">
            <motion.path
              fill="#9E0B0F"
              animate={{
                d: [
                  "M0 0 H1440 V30 C1200 90 960 0 720 50 C480 90 240 10 0 60z",
                  "M0 0 H1440 V60 C1200 10 960 90 720 30 C480 0 240 90 0 30z",
                  "M0 0 H1440 V30 C1200 90 960 0 720 50 C480 90 240 10 0 60z",
                ],
              }}
              transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
            />
          </svg>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------ */
/* Bottom marquee ticker                                                */
/* ------------------------------------------------------------------ */
export function Ticker({ items = TICKER }: { items?: string[] }) {
  const row = [...items, ...items];
  return (
    <div className="fixed inset-x-0 bottom-0 z-[60] overflow-hidden border-t border-[#D4B06A]/30 bg-[#5A1A2B] py-1.5">
      <div className="marquee flex w-max whitespace-nowrap">
        {[0, 1].map((k) => (
          <div key={k} className="flex">
            {row.map((t, i) => (
              <span key={i} className="px-4 text-[11px] font-semibold uppercase tracking-[0.25em] text-[#EBDDBF]">
                {t} <Sparkle size={11} className="ml-4 inline-block -mt-0.5 fill-[#D4B06A] text-[#D4B06A]" aria-hidden />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Hero: the showroom                                                   */
/* ------------------------------------------------------------------ */
const shelfColors = [...PICK_SILKS, ...RACK].map((s) => [s.body, s.border] as const);

function Shelf({ side }: { side: "left" | "right" }) {
  return (
    <div
      className="absolute top-[14%] h-[62%] w-[34%] rounded-sm bg-[#3B1A10] p-2 shadow-2xl"
      style={{
        [side]: "-2%",
        transform: `perspective(900px) rotateY(${side === "left" ? 38 : -38}deg)`,
        transformOrigin: side === "left" ? "left center" : "right center",
      }}
    >
      <div className="grid h-full grid-cols-6 grid-rows-7 gap-1.5">
        {Array.from({ length: 42 }).map((_, i) => {
          const [b, br] = shelfColors[(i * 7 + (side === "left" ? 0 : 3)) % shelfColors.length];
          return <FoldTile key={i} body={b} border={br} />;
        })}
      </div>
    </div>
  );
}

export function Hero({ data, intro = true }: { data: HomeData["hero"]; intro?: boolean }) {
  const look = data.looks;
  const at = (i: number) => look[i % Math.max(1, look.length)]!;
  const d0 = intro ? 3.3 : 0.2;
  return (
    <section id="home" className="relative h-screen min-h-[640px] overflow-hidden bg-[#2A0F08]">
      <div className="kenburns absolute inset-0">
        {hasPhoto(data.image || "hero") ? (
          <Scene k={data.image || "hero"} alt="GeetVastra couture suits" priority sizes="100vw" />
        ) : (
        <>
        {/* back wall */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_30%,#8A4B23_0%,#4A1E0E_45%,#200A05_100%)]" />
        {/* ceiling lights */}
        <div className="absolute inset-x-[20%] top-[6%] flex justify-between">
          {Array.from({ length: 9 }).map((_, i) => (
            <span key={i} className="h-2 w-2 rounded-full bg-[#FFE7A8] shadow-[0_0_24px_10px_rgba(255,214,120,0.55)]" />
          ))}
        </div>
        {/* golden arch & frame */}
        <div className="absolute left-1/2 top-[16%] h-[46%] w-[22%] -translate-x-1/2 rounded-t-full border-[6px] border-[#B8924A] bg-gradient-to-b from-[#7A2E12] to-[#3B1208] shadow-[0_0_80px_rgba(212, 176, 106,0.35)]">
          <div className="absolute inset-[16%] rounded-t-full border-2 border-[#D4B06A]/60 bg-[radial-gradient(circle_at_50%_40%,#F2C230_0%,#B7791F_40%,transparent_70%)] opacity-80" />
        </div>
        <Shelf side="left" />
        <Shelf side="right" />
        {/* floor */}
        <div className="absolute inset-x-0 bottom-0 h-[30%] bg-gradient-to-b from-[#C9A98A] to-[#8E6E52]" style={{ clipPath: "polygon(22% 0, 78% 0, 100% 100%, 0 100%)" }} />
        {/* models */}
        {look.length > 0 && (<>
        <div className="absolute bottom-[3%] left-[30%] h-[68%]">
          <ModelFigure silk={at(2).silk} blouse={at(2).blouse} skin={at(2).skin} className="h-full drop-shadow-2xl" sway />
        </div>
        <div className="absolute bottom-[3%] left-[50%] h-[66%]">
          <ModelFigure silk={at(5).silk} blouse={at(5).blouse} skin={at(5).skin} flip className="h-full drop-shadow-2xl" sway />
        </div>
        <div className="absolute bottom-[3%] left-[6%] h-[58%] opacity-90">
          <ModelFigure silk={at(6).silk} blouse={at(6).blouse} skin={at(6).skin} className="h-full" />
        </div>
        </>)}
        </>
        )}
      </div>
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-black/30" />

      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: d0, duration: 0.9 }}
        className="absolute bottom-20 left-[5vw] max-w-xl text-white"
      >
        {data.eyebrow && <p className="eyebrow !text-[#EBDDBF]">{data.eyebrow}</p>}
        <h1 className="mt-3 text-5xl font-extrabold leading-[1.02] md:text-7xl">
          {data.title} <span className="grad-gold">{data.highlight}</span>
        </h1>
        <div className="mt-6 flex flex-wrap gap-3">
          {data.cta1Label && (
            <a href={data.cta1Href || "#"} className="btn-gold">
              {data.cta1Label} <span className="knob"><ArrowRight size={15} strokeWidth={2.5} /></span>
            </a>
          )}
          {data.cta2Label && (
            <a href={data.cta2Href || "#"} className="rounded-full border border-white/40 px-5 py-2.5 text-sm font-semibold backdrop-blur hover:bg-white/10">
              {data.cta2Label}
            </a>
          )}
        </div>
      </motion.div>
      <motion.p
        initial={{ opacity: 0, x: 30 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: d0 + 0.3, duration: 0.8 }}
        className="absolute bottom-20 right-[5vw] max-w-[220px] text-right text-xl font-bold leading-tight text-white"
      >
        {data.aside}
        {data.asideSub && <span className="mt-2 block text-xs font-normal text-white/70">{data.asideSub}</span>}
      </motion.p>
    </section>
  );
}
