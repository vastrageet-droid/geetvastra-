"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Menu, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Logo } from "@/components/art";
import type { MenuData } from "@/lib/menu";
import { HeaderActions, iconBtn, type HeaderUser } from "./header";

type Leaf = { href: string; label: string };
type Drop = MenuData["menus"][number];

/**
 * Store header: logo left, menu in the middle, actions right; a centred logo and a drawer on small screens. `over` lets it sit transparent on the opening
 * slider until the page scrolls or a dropdown opens.
 */
export function MegaNav({ user, menu, over = false }: { user: HeaderUser; menu: MenuData; over?: boolean }) {
  const path = usePathname();
  const [open, setOpen] = useState<string | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [top, setTop] = useState(true);
  const nav = useRef<HTMLElement>(null);
  const closing = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = (key: string) => (clearTimeout(closing.current), setOpen(key));
  const hide = () => {
    clearTimeout(closing.current);
    closing.current = setTimeout(() => setOpen(null), 160);
  };

  useEffect(() => {
    setOpen(null);
    setDrawer(false);
  }, [path]);
  useEffect(() => {
    const scroll = () => setTop(window.scrollY < 60);
    const key = (e: KeyboardEvent) => e.key === "Escape" && (setOpen(null), setDrawer(false));
    const click = (e: MouseEvent) => !nav.current?.contains(e.target as Node) && setOpen(null);
    scroll();
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("keydown", key);
    window.addEventListener("mousedown", click);
    return () => {
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("keydown", key);
      window.removeEventListener("mousedown", click);
    };
  }, []);
  useEffect(() => {
    document.documentElement.style.overflow = drawer ? "hidden" : "";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [drawer]);

  // scrolling on closes an open dropdown; a small nudge of the wheel does not
  useEffect(() => {
    if (!open) return;
    const from = window.scrollY;
    const away = () => Math.abs(window.scrollY - from) > 80 && setOpen(null);
    window.addEventListener("scroll", away, { passive: true });
    return () => window.removeEventListener("scroll", away);
  }, [open]);

  const clear = over && top && !open;
  const [first, ...rest] = menu.menus;
  const links = [...menu.featured, ...(menu.sale ? [{ href: "/sale", label: "Sale" }] : [])];
  const panel = menu.menus.find((m) => m.key === open);
  const item = "whitespace-nowrap py-2 underline-offset-8 hover:underline";
  const drop = (m: Drop) => (
    <button key={m.key} type="button" data-testid={`nav-${m.key}`} aria-expanded={open === m.key} onMouseEnter={() => show(m.key)} onClick={() => setOpen((v) => (v === m.key ? null : m.key))} className={item + " inline-flex items-center gap-1" + (open === m.key ? " underline" : "")}>
      {m.label} <ChevronDown size={14} strokeWidth={1.75} aria-hidden className={"transition-transform duration-300 " + (open === m.key ? "rotate-180" : "")} />
    </button>
  );

  return (
    <header
      ref={nav}
      data-testid="mega-nav"
      onMouseLeave={hide}
      className={"sticky top-0 z-[70] transition-colors duration-300 " + (over ? "-mb-16 md:-mb-20 " : "") + (clear ? "text-white" : "bg-white text-wine shadow-[0_1px_0_var(--color-line)]")}
    >
      <div className="grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-4 px-5 md:h-20 md:px-10 xl:grid-cols-[auto_1fr_auto] xl:gap-8">
        <button onClick={() => setDrawer(true)} className={iconBtn + " -ml-2.5 xl:hidden"} aria-label="Open menu" data-testid="nav-burger">
          <Menu size={22} strokeWidth={1.5} aria-hidden />
        </button>
        <Link href="/" aria-label="GeetVastra home">
          <Logo light={clear} />
        </Link>
        <nav aria-label="Main" className="flex items-center justify-center gap-5 text-[0.95rem] max-xl:hidden 2xl:gap-8">
          {first && drop(first)}
          {links.map((l) => (
            <Link key={l.href + l.label} href={l.href} onMouseEnter={hide} className={item}>
              {l.label}
            </Link>
          ))}
          {rest.map(drop)}
        </nav>
        <HeaderActions user={user} />
      </div>

      <AnimatePresence>
        {panel && (
          <motion.div
            data-testid="nav-panel"
            onMouseEnter={() => show(panel.key)}
            initial={{ clipPath: "inset(0 0 100% 0)" }}
            animate={{ clipPath: "inset(0 0 0% 0)" }}
            exit={{ clipPath: "inset(0 0 100% 0)" }}
            transition={{ duration: 0.4, ease: [0.22, 0.8, 0.24, 1] }}
            className="absolute inset-x-0 top-full hidden max-h-[calc(100vh-7.5rem)] overflow-y-auto border-t border-line bg-white px-10 pb-12 pt-9 text-ink xl:block"
            data-lenis-prevent
          >
            <div key={panel.key} className="flex justify-between gap-10">
              {panel.groups.map((g) => (
                <div key={g.key} className="min-w-0">
                  <p className="text-soft">{g.title}</p>
                  <ul className="mt-3 space-y-2">
                    {g.links.map((l) => (
                      <li key={l.href + l.label}>
                        <Link href={l.href} onClick={() => setOpen(null)} className="hover:text-wine hover:underline hover:underline-offset-4">
                          {l.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              {panel.image && (
                <Link href={panel.imageHref || "/shop"} onClick={() => setOpen(null)} className="group block w-[220px] shrink-0">
                  <span className="relative block aspect-[4/5] overflow-hidden bg-mist">
                    <Image src={panel.image} alt="" fill sizes="220px" unoptimized={panel.image.startsWith("/uploads/")} className="object-cover transition-transform duration-[1.2s] ease-cloth group-hover:scale-[1.04]" />
                  </span>
                  {panel.imageLabel && <span className="mt-2 block group-hover:underline group-hover:underline-offset-4">{panel.imageLabel}</span>}
                </Link>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* mobile drawer: rendered on <body> so no sticky parent can cover it */}
      {typeof document !== "undefined" && createPortal(<AnimatePresence>{drawer && <Drawer menu={menu} user={user} onClose={() => setDrawer(false)} />}</AnimatePresence>, document.body)}
    </header>
  );
}

const USEFUL: Leaf[] = [
  { href: "/wishlist", label: "Wishlist" },
  { href: "/account/orders", label: "Track my order" },
  { href: "/contact", label: "Contact us" },
];

/** Phone and tablet menu: the same dropdowns, opened one inside the other. */
function Drawer({ menu, user, onClose }: { menu: MenuData; user: HeaderUser; onClose: () => void }) {
  const links = [...menu.featured, ...(menu.sale ? [{ href: "/sale", label: "Sale" }] : [])];
  const small: Leaf[] = [{ href: user ? "/account" : "/login", label: user ? "My account" : "Log in" }, ...USEFUL];
  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-[200] bg-ink/40 xl:hidden" />
      <motion.aside
        initial={{ x: "-100%" }}
        animate={{ x: 0 }}
        exit={{ x: "-100%" }}
        transition={{ duration: 0.4, ease: [0.22, 0.8, 0.24, 1] }}
        className="fixed inset-y-0 left-0 z-[201] flex w-[min(400px,88vw)] flex-col bg-white text-ink xl:hidden"
        data-lenis-prevent
        data-testid="nav-drawer"
      >
        <div className="flex h-16 shrink-0 items-center justify-between px-5">
          <Logo light={false} />
          <button onClick={onClose} className={iconBtn + " -mr-2.5"} aria-label="Close menu">
            <X size={22} strokeWidth={1.5} aria-hidden />
          </button>
        </div>
        <nav aria-label="Menu" className="flex-1 overflow-y-auto px-5 pb-10 pt-2">
          <ul className="font-display text-[1.5rem] leading-snug">
            {links.map((l) => (
              <li key={l.href + l.label}>
                <Link href={l.href} onClick={onClose} className="block py-2">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          {menu.menus.map((m, i) => (
            <details key={m.key} open={i === 0} className="group/menu border-t border-line">
              <summary className="flex list-none items-center justify-between py-3 font-display text-[1.5rem] [&::-webkit-details-marker]:hidden">
                {m.label} <ChevronDown size={18} strokeWidth={1.5} aria-hidden className="transition-transform group-open/menu:rotate-180" />
              </summary>
              <div className="pb-3">
                {m.groups.map((g) => (
                  <details key={g.key} className="group/list">
                    <summary className="flex min-h-11 list-none items-center justify-between font-medium [&::-webkit-details-marker]:hidden">
                      {g.title} <ChevronDown size={16} strokeWidth={1.5} aria-hidden className="transition-transform group-open/list:rotate-180" />
                    </summary>
                    <ul className="pb-3 pl-4">
                      {g.links.map((l) => (
                        <li key={l.href + l.label}>
                          <Link href={l.href} onClick={onClose} className="block py-2 text-soft">
                            {l.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </details>
                ))}
              </div>
            </details>
          ))}
          <ul className="border-t border-line pt-4">
            {small.map((l) => (
              <li key={l.href}>
                <Link href={l.href} onClick={onClose} className="block py-2">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </motion.aside>
    </>
  );
}
