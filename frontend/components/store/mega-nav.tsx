"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Logo } from "@/components/art";
import type { MenuData } from "@/lib/menu";
import { HeaderActions, iconBtn, type HeaderUser } from "./header";

type Leaf = { href: string; label: string };

const SHOP_BY: Leaf[] = [
  { href: "/shop?sort=popular", label: "Best selling" },
  { href: "/shop?ready=1", label: "Ready to ship" },
  { href: "/shop?max=10000", label: "Under ₹10,000" },
  { href: "/shop?min=10000&max=20000", label: "₹10,000 to ₹20,000" },
  { href: "/sale", label: "On sale" },
];
const SERVICES: Leaf[] = [
  { href: "/appointments", label: "Book a video call" },
  { href: "/stores", label: "Our stores" },
  { href: "/policies/size-guide", label: "Size guide" },
  { href: "/gift-cards", label: "Gift cards" },
];
const HELP: Leaf[] = [
  { href: "/account/orders", label: "Track my order" },
  { href: "/policies/shipping", label: "Shipping" },
  { href: "/policies/returns", label: "Returns and exchanges" },
  { href: "/contact", label: "Contact us" },
  { href: "/about", label: "Our story" },
];
const occasionHref = (o: string) => `/shop?occasion=${encodeURIComponent(o)}`;

/**
 * Store header: links left, logo centred, actions right. `over` lets it sit transparent on the opening
 * film until the page scrolls or the shop panel opens.
 */
export function MegaNav({ user, menu, over = false }: { user: HeaderUser; menu: MenuData; over?: boolean }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [top, setTop] = useState(true);
  const nav = useRef<HTMLElement>(null);
  const closing = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = () => (clearTimeout(closing.current), setOpen(true));
  const hide = () => {
    clearTimeout(closing.current);
    closing.current = setTimeout(() => setOpen(false), 160);
  };

  useEffect(() => {
    setOpen(false);
    setDrawer(false);
  }, [path]);
  useEffect(() => {
    const scroll = () => setTop(window.scrollY < 60);
    const key = (e: KeyboardEvent) => e.key === "Escape" && (setOpen(false), setDrawer(false));
    const click = (e: MouseEvent) => !nav.current?.contains(e.target as Node) && setOpen(false);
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

  const clear = over && top && !open;
  const links = [...menu.featured.slice(0, 4), ...(menu.sale ? [{ href: "/sale", label: "Sale" }] : [])];
  const item = "py-2 underline-offset-8 hover:underline";

  return (
    <header
      ref={nav}
      data-testid="mega-nav"
      onMouseLeave={hide}
      className={"sticky top-0 z-[70] transition-colors duration-300 " + (over ? "-mb-16 md:-mb-20 " : "") + (clear ? "text-white" : "bg-white text-wine shadow-[0_1px_0_var(--color-line)]")}
    >
      <div className="grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-4 px-5 md:h-20 md:px-10">
        <nav aria-label="Main" className="flex items-center gap-7 text-[0.95rem]">
          <button onClick={() => setDrawer(true)} className={iconBtn + " -ml-2.5 lg:hidden"} aria-label="Open menu" data-testid="nav-burger">
            <Menu size={22} strokeWidth={1.5} aria-hidden />
          </button>
          <button type="button" data-testid="nav-shop" aria-expanded={open} onMouseEnter={show} onClick={() => setOpen((v) => !v)} className={item + " max-lg:hidden" + (open ? " underline" : "")}>
            Shop
          </button>
          {links.map((l) => (
            <Link key={l.href} href={l.href} onMouseEnter={hide} className={item + " whitespace-nowrap max-lg:hidden"}>
              {l.label}
            </Link>
          ))}
        </nav>
        <Link href="/" aria-label="GeetVastra home">
          <Logo light={clear} />
        </Link>
        <HeaderActions user={user} />
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            data-testid="panel-shop"
            onMouseEnter={show}
            initial={{ clipPath: "inset(0 0 100% 0)" }}
            animate={{ clipPath: "inset(0 0 0% 0)" }}
            exit={{ clipPath: "inset(0 0 100% 0)" }}
            transition={{ duration: 0.4, ease: [0.22, 0.8, 0.24, 1] }}
            className="absolute inset-x-0 top-full hidden border-t border-line bg-white px-10 pb-12 pt-9 text-ink lg:block"
          >
            <div className="grid grid-cols-4 gap-10">
              <div>
                <p className="text-soft">Style</p>
                <ul className="mt-3 space-y-1">
                  {menu.categories.map((c) => (
                    <li key={c.slug}>
                      <Link href={`/category/${c.slug}`} className="font-display text-[1.35rem] leading-snug hover:text-wine hover:underline hover:underline-offset-4">
                        {c.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              <PanelCol title="Occasion" links={menu.occasions.map((o) => ({ href: occasionHref(o), label: o }))} />
              <PanelCol title="Browse" links={[{ href: "/shop", label: "All suits" }, ...SHOP_BY]} />
              <PanelCol title="Services" links={SERVICES} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* mobile drawer: rendered on <body> so no sticky parent can cover it */}
      {typeof document !== "undefined" && createPortal(<AnimatePresence>{drawer && <Drawer menu={menu} user={user} onClose={() => setDrawer(false)} />}</AnimatePresence>, document.body)}
    </header>
  );
}

function PanelCol({ title, links }: { title: string; links: Leaf[] }) {
  return (
    <div>
      <p className="text-soft">{title}</p>
      <ul className="mt-3 space-y-2">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="hover:text-wine hover:underline hover:underline-offset-4">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Drawer({ menu, user, onClose }: { menu: MenuData; user: HeaderUser; onClose: () => void }) {
  const small: Leaf[] = [{ href: user ? "/account" : "/login", label: user ? "My account" : "Log in" }, { href: "/wishlist", label: "Wishlist" }, ...SERVICES, ...HELP];
  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-[200] bg-ink/40 lg:hidden" />
      <motion.aside
        initial={{ x: "-100%" }}
        animate={{ x: 0 }}
        exit={{ x: "-100%" }}
        transition={{ duration: 0.4, ease: [0.22, 0.8, 0.24, 1] }}
        className="fixed inset-y-0 left-0 z-[201] flex w-[min(400px,88vw)] flex-col bg-white text-ink lg:hidden"
        data-lenis-prevent
        data-testid="nav-drawer"
      >
        <div className="flex h-16 shrink-0 items-center justify-between px-5">
          <Logo light={false} />
          <button onClick={onClose} className={iconBtn + " -mr-2.5"} aria-label="Close menu">
            <X size={22} strokeWidth={1.5} aria-hidden />
          </button>
        </div>
        <nav aria-label="Menu" className="flex-1 overflow-y-auto px-5 pb-10 pt-4">
          <ul className="font-display text-[1.6rem] leading-snug">
            {[{ href: "/shop", label: "All suits" }, ...menu.categories.map((c) => ({ href: `/category/${c.slug}`, label: c.name })), ...(menu.sale ? [{ href: "/sale", label: "Sale" }] : [])].map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="block py-1.5">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-8 text-soft">Occasion</p>
          <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
            {menu.occasions.map((o) => (
              <li key={o}>
                <Link href={occasionHref(o)} className="block py-1.5">
                  {o}
                </Link>
              </li>
            ))}
          </ul>
          <ul className="mt-6 border-t border-line pt-5">
            {[...menu.featured.filter((l) => !l.href.startsWith("/category")), ...small].map((l) => (
              <li key={l.href + l.label}>
                <Link href={l.href} className="block py-2">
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
