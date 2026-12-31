"use client";

import { AnimatePresence, motion } from "framer-motion";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/** Thin wine line across the top while the next page loads after a link click. */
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
          className="pointer-events-none fixed inset-x-0 top-0 z-[400] h-[2px]"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.3 } }}
        >
          <motion.div
            className="h-full bg-wine"
            initial={{ width: "0%" }}
            animate={{ width: state === "done" ? "100%" : "86%" }}
            transition={state === "done" ? { duration: 0.25, ease: "easeOut" } : { duration: 7, ease: [0.1, 0.7, 0.2, 1] }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Shown by app/(store)/loading.tsx while a store page streams in: the shape of a product grid. */
export function PageLoading() {
  return (
    <div role="status" aria-label="Loading" className="animate-pulse">
      <div className="h-10 w-56 bg-mist" />
      <div className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="aspect-[3/4] bg-mist" />
        ))}
      </div>
    </div>
  );
}
