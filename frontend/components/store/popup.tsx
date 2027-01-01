"use client";

import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { Photo } from "@gv/shared/ui/photo";
import { subscribe } from "@/app/actions/store";
import type { HomeConfig } from "@/lib/home-types";

const KEY = "gv-popup";
const DAY = 86_400_000;
/** Never in the way of paying, logging in or managing an order. */
const QUIET = /^\/(cart|checkout|order|account|login|register)/;

/** Opens once, a few seconds into a visit. Content and timing come from Admin → Homepage → Popup. */
export function Popup({ data }: { data: HomeConfig["popup"] }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();
  const box = useRef<HTMLDivElement>(null);
  const quiet = QUIET.test(path);

  const rest = (days: number) => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ title: data.title, until: Date.now() + days * DAY }));
    } catch {}
  };
  const close = () => {
    setOpen(false);
    if (!note?.ok) rest(data.days);
  };

  useEffect(() => {
    if (!data.enabled || !data.title || quiet) return;
    try {
      // a new headline is a new popup, so it may show again
      const seen = JSON.parse(localStorage.getItem(KEY) ?? "null");
      if (seen?.title === data.title && seen.until > Date.now()) return;
    } catch {}
    // with the menu, cart, search or size chart open, wait until the visitor is done there
    const ready = () => {
      if (document.querySelector("aside.fixed, [role=dialog]")) t = setTimeout(ready, 2000);
      else setOpen(true);
    };
    let t = setTimeout(ready, data.delay * 1000);
    return () => clearTimeout(t);
  }, [data, quiet]);

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") return close();
      if (e.key !== "Tab") return;
      const all = box.current!.querySelectorAll<HTMLElement>("a[href], button:not(:disabled), input");
      const [a, z] = [all[0], all[all.length - 1]];
      if (e.shiftKey ? document.activeElement === a || document.activeElement === box.current : document.activeElement === z) {
        e.preventDefault();
        (e.shiftKey ? z : a).focus();
      }
    };
    document.documentElement.style.overflow = "hidden";
    window.addEventListener("keydown", key);
    return () => {
      document.documentElement.style.overflow = "";
      window.removeEventListener("keydown", key);
      before?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {open && !quiet && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35 }}
          onMouseDown={(e) => e.target === e.currentTarget && close()}
          className="fixed inset-0 z-[300] grid place-items-end bg-ink/50 md:place-items-center md:p-6"
          data-lenis-prevent
        >
          <motion.div
            ref={box}
            role="dialog"
            aria-modal="true"
            aria-labelledby="popup-title"
            tabIndex={-1}
            data-testid="popup"
            initial={{ y: 48, clipPath: "inset(0 0 100% 0)" }}
            animate={{ y: 0, clipPath: "inset(0 0 0% 0)" }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ duration: 0.65, ease: [0.22, 0.8, 0.24, 1] }}
            className={"relative grid max-h-[92svh] w-full overflow-y-auto bg-white text-ink outline-none " + (data.image ? "md:max-w-[820px] md:grid-cols-[0.85fr_1fr]" : "md:max-w-[460px]")}
          >
            {data.image && (
              <div className="relative h-[30svh] bg-mist md:h-auto md:min-h-[480px]">
                <Photo src={data.image} alt="" fill sizes="(max-width: 767px) 100vw, 380px" unoptimized={data.image.startsWith("/uploads/")} className="object-cover object-top" />
              </div>
            )}
            <div className="flex flex-col justify-center px-6 pb-8 pt-7 md:px-11 md:py-14">
              <h2 id="popup-title" className="text-[2rem] text-wine md:text-[2.6rem]">
                {data.title}
              </h2>
              {data.text && <p className="mt-3 text-soft">{data.text}</p>}
              {data.signup && !note?.ok && (
                <form
                  className="mt-6"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    start(async () => {
                      const r = await subscribe(String(f.get("phone") ?? ""), String(f.get("email") ?? ""));
                      setNote(r);
                      if (r.ok) rest(365);
                    });
                  }}
                >
                  <input name="phone" type="tel" inputMode="numeric" required autoComplete="tel" maxLength={16} placeholder="Mobile number" aria-label="Mobile number" className="input" />
                  <input name="email" type="email" autoComplete="email" placeholder="Email (optional)" aria-label="Email (optional)" className="input mt-3" />
                  <button disabled={pending} className="btn-pink mt-3 w-full disabled:opacity-60">
                    {pending ? "Signing up…" : "Sign up"}
                  </button>
                </form>
              )}
              <p role="status" className={"text-sm " + (note ? "mt-4 " : "") + (note?.ok ? "text-base text-wine" : "text-[#B3152B]")}>
                {note?.message}
              </p>
              {data.ctaLabel && data.ctaHref && (
                <Link href={data.ctaHref} onClick={close} className={data.signup ? "link mt-5 self-start font-medium text-wine" : "btn-pink mt-7 self-start"}>
                  {data.ctaLabel}
                </Link>
              )}
            </div>
            <button type="button" onClick={close} aria-label="Close" className="absolute right-3 top-3 grid h-11 w-11 place-items-center bg-white text-wine transition-colors hover:bg-wine hover:text-white">
              <X size={20} strokeWidth={1.5} aria-hidden />
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
