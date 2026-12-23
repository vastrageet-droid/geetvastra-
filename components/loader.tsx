"use client";

import { AnimatePresence, motion, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { useLenis } from "lenis/react";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const EASE = [0.76, 0, 0.24, 1] as const;

/**
 * The GeetVastra circle mark as SVG, drawn stroke by stroke with CSS (globals.css, .gvl-*), so it animates
 * straight from the server HTML before any JavaScript runs. `loop` keeps redrawing it.
 */
export function MarkDraw({ size = 112, loop = false }: { size?: number; loop?: boolean }) {
  return (
    <svg viewBox="0 0 1280 1280" width={size} height={size} aria-hidden className={loop ? "gvl-loop" : ""}>
      <circle className="gvl-ring" pathLength={1} cx="640" cy="640" r="535" fill="none" stroke="#D4B06A" strokeWidth="10" />
      <path
        className="gvl-wave"
        pathLength={1}
        d="M318 698 C 380 585, 455 470, 530 462 C 600 455, 630 540, 638 610 C 652 745, 690 840, 762 840 C 840 838, 915 720, 958 600"
        fill="none"
        stroke="#F6EFE4"
        strokeWidth="24"
        strokeLinecap="round"
      />
      <circle className="gvl-dot" cx="960" cy="588" r="40" fill="#D4B06A" />
    </svg>
  );
}

declare global {
  interface Window {
    __gvFrames?: number;
  }
}

// false only until the loader has finished once in this document: client-side page changes never show it again
let booted = false;

/**
 * Full-screen brand loader for a fresh page load. Waits for fonts, the window load event and (on the homepage)
 * the first film frames, with a minimum time so the mark can draw and a cap so it never blocks for long.
 * The full animation plays once per browser session; later reloads get a short version.
 */
export function SiteLoader({ waitFrames = false }: { waitFrames?: boolean }) {
  // after the first load (client-side page changes) it starts hidden, so it never flashes or wipes
  const [show, setShow] = useState(() => !booted);
  const [quick, setQuick] = useState(false);
  const [live, setLive] = useState(false);
  const target = useSpring(0, { stiffness: 60, damping: 20 });
  const width = useTransform(target, (v) => `${Math.round(v * 100)}%`);
  const [pct, setPct] = useState(0);
  const reduce = useReducedMotion();
  const lenis = useLenis();

  useEffect(() => target.on("change", (v) => setPct(Math.round(v * 100))), [target]);

  useEffect(() => {
    if (booted) return;
    const seen = sessionStorage.getItem("gv_loaded") === "1";
    setQuick(seen || !!reduce);
    setLive(true);
    const min = seen || reduce ? 500 : 2100;
    const max = seen ? 2500 : 5000;
    const t0 = performance.now();
    let fonts = false;
    let loaded = document.readyState === "complete";
    let frames = waitFrames ? (window.__gvFrames ?? 0) : 1;
    let done = false;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const finish = () => {
      if (done) return;
      done = true;
      target.set(1);
      timers.push(
        setTimeout(() => {
          booted = true;
          sessionStorage.setItem("gv_loaded", "1");
          setShow(false);
        }, Math.max(350, min - (performance.now() - t0))),
      );
    };
    const update = () => {
      const v = (fonts ? 0.2 : 0) + (loaded ? 0.3 : 0) + 0.5 * Math.min(1, frames);
      target.set(Math.max(target.get(), v * 0.96));
      if (v >= 1) finish();
    };
    const onLoad = () => ((loaded = true), update());
    const onFrames = (e: Event) => ((frames = (e as CustomEvent<number>).detail), update());
    document.fonts?.ready.then(() => ((fonts = true), update()));
    window.addEventListener("load", onLoad);
    window.addEventListener("gv:frames", onFrames);
    timers.push(setTimeout(finish, max));
    // keep the bar moving a little while waiting
    target.set(0.08);
    update();
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener("load", onLoad);
      window.removeEventListener("gv:frames", onFrames);
    };
  }, [waitFrames, reduce, target]);

  // no scrolling underneath while it is up
  useEffect(() => {
    const html = document.documentElement;
    if (show) {
      lenis?.stop();
      html.classList.add("gv-loading");
    } else {
      lenis?.start();
      html.classList.remove("gv-loading");
    }
  }, [show, lenis]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="loader"
          role="status"
          aria-live="polite"
          aria-label="Loading GeetVastra"
          data-testid="site-loader"
          className={"fixed inset-0 z-[300] grid place-items-center bg-[#3A0F1B] " + (quick ? "gvl-quick" : "")}
          initial={{ clipPath: "inset(0% 0% 0% 0%)" }}
          exit={reduce ? { opacity: 0, transition: { duration: 0.3 } } : { clipPath: "inset(0% 0% 100% 0%)", transition: { duration: 0.9, ease: EASE } }}
        >
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,rgba(212,176,106,0.16),transparent_60%)]" />
          {/* gold edge that sweeps up with the exit */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#D4B06A] to-transparent" />
          <motion.div className="relative flex flex-col items-center" exit={{ opacity: 0, y: -24, transition: { duration: 0.35 } }}>
            <MarkDraw size={112} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/wordmark-dark.png" width={619} height={167} alt="गीत वस्त्र" fetchPriority="high" className="gvl-word mt-6 h-14 w-auto" />
            <div className="gvl-meter mt-9 flex w-52 flex-col items-center gap-3">
              <div className="relative h-px w-full overflow-hidden bg-[#F6EFE4]/15">
                {live ? (
                  <motion.div style={{ width }} className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#B8924A] via-[#D4B06A] to-[#EBDDBF] shadow-[0_0_10px_rgba(212,176,106,0.8)]" />
                ) : (
                  <div className="gvl-shimmer absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-[#D4B06A] to-transparent" />
                )}
              </div>
              <p className="font-serif text-xs tracking-[0.4em] text-[#D4B06A]/80 tabular-nums" data-testid="loader-pct">
                {live ? String(pct).padStart(2, "0") + "%" : "\u00a0"}
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Thin gold bar across the top while the next page loads after a link click. */
export function NavProgress() {
  const path = usePathname();
  const sp = useSearchParams();
  const key = path + "?" + sp.toString();
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");
  const first = useRef(true);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || !a.href || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || (url.pathname === location.pathname && url.search === location.search)) return;
      setState("loading");
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setState((s) => (s === "loading" ? "done" : s));
  }, [key]);

  useEffect(() => {
    if (state === "idle") return;
    const t = setTimeout(() => setState("idle"), state === "done" ? 450 : 12000);
    return () => clearTimeout(t);
  }, [state]);

  return (
    <AnimatePresence>
      {state !== "idle" && (
        <motion.div
          key="bar"
          data-testid="nav-progress"
          className="pointer-events-none fixed inset-x-0 top-0 z-[400] h-[2.5px]"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.3 } }}
        >
          <motion.div
            className="h-full bg-gradient-to-r from-[#7F5F26] via-[#D4B06A] to-[#EBDDBF] shadow-[0_0_12px_rgba(212,176,106,0.9)]"
            initial={{ width: "0%" }}
            animate={{ width: state === "done" ? "100%" : "86%" }}
            transition={state === "done" ? { duration: 0.25, ease: "easeOut" } : { duration: 7, ease: [0.1, 0.7, 0.2, 1] }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Shown by app/(store)/loading.tsx while a store page streams in. */
export function PageLoading() {
  return (
    <div className="grid min-h-[60vh] place-items-center" role="status" aria-label="Loading">
      <div className="flex flex-col items-center gap-4">
        <div className="rounded-full bg-[#3A0F1B] p-3 shadow-[0_18px_40px_-18px_rgba(58,15,27,0.8)]">
          <MarkDraw size={64} loop />
        </div>
        <p className="font-serif text-sm italic tracking-wide text-[#7F5F26]">Unfolding the collection…</p>
      </div>
    </div>
  );
}
