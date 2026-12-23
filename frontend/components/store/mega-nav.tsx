"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, CalendarDays, ChevronDown, Gift, HelpCircle, MapPin, Menu, MessageCircle, Package, Ruler, Sparkles, Truck, Undo2, X, Zap } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Logo } from "@/components/art";
import type { MenuData } from "@/lib/menu";
import { HeaderActions, type HeaderUser } from "./header";

type Leaf = { href: string; label: string; hint?: string; icon?: React.ReactNode };
type Item = { key: string; label: string; href?: string; panel?: "shop" | "services" | "help" };

const ITEMS: Item[] = [
  { key: "home", label: "Home", href: "/" },
  { key: "shop", label: "Shop", href: "/shop", panel: "shop" },
  { key: "sale", label: "Sale", href: "/sale" },
  { key: "journal", label: "Journal", href: "/journal" },
  { key: "services", label: "Services", panel: "services" },
  { key: "help", label: "Help", panel: "help" },
];

const SHOP_BY: Leaf[] = [
  { href: "/shop?sort=new", label: "New arrivals" },
  { href: "/shop?sort=popular", label: "Bestsellers" },
  { href: "/shop?ready=1", label: "Ready to ship" },
  { href: "/shop?sort=rating", label: "Top rated" },
  { href: "/shop?max=10000", label: "Under ₹10,000" },
  { href: "/sale", label: "On sale" },
];

const SERVICES: Leaf[] = [
  { href: "/appointments", label: "Book a styling call", hint: "Video or in-store, free", icon: <CalendarDays size={16} /> },
  { href: "/stores", label: "Store locator", hint: "Visit our studio", icon: <MapPin size={16} /> },
  { href: "/gift-cards", label: "Gift cards", hint: "₹2,000 to ₹25,000", icon: <Gift size={16} /> },
  { href: "/policies/faq", label: "Custom fitting", hint: "Made to your measurements", icon: <Ruler size={16} /> },
];

const HELP: Leaf[] = [
  { href: "/account/orders", label: "Track my order", icon: <Package size={16} /> },
  { href: "/policies/shipping", label: "Shipping & delivery", icon: <Truck size={16} /> },
  { href: "/policies/returns", label: "Returns & exchanges", icon: <Undo2 size={16} /> },
  { href: "/policies/faq", label: "FAQs", icon: <HelpCircle size={16} /> },
  { href: "/contact", label: "Contact us", icon: <MessageCircle size={16} /> },
  { href: "/about", label: "Our story", icon: <Sparkles size={16} /> },
];

const occasionHref = (o: string) => `/shop?occasion=${encodeURIComponent(o)}`;

function isActive(path: string, it: Item) {
  if (it.key === "home") return path === "/";
  if (it.key === "shop") return path.startsWith("/shop") || path.startsWith("/category") || path.startsWith("/product");
  if (it.key === "services") return ["/appointments", "/stores", "/gift-cards"].some((p) => path.startsWith(p));
  if (it.key === "help") return ["/policies", "/contact", "/about"].some((p) => path.startsWith(p));
  return !!it.href && path.startsWith(it.href);
}

/** Store header with smooth dropdowns (desktop) and an accordion drawer (mobile). */
export function MegaNav({ user, menu, fixed = false, offset = false }: { user: HeaderUser; menu: MenuData; fixed?: boolean; offset?: boolean }) {
  const path = usePathname();
  const [open, setOpen] = useState<string | null>(null);
  const [dir, setDir] = useState(0);
  const [drawer, setDrawer] = useState(false);
  const closeT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navRef = useRef<HTMLElement>(null);

  const order = ITEMS.filter((i) => i.panel).map((i) => i.key);
  const show = (k: string | null) => {
    if (closeT.current) clearTimeout(closeT.current);
    setOpen((cur) => {
      if (cur && k) setDir(order.indexOf(k) > order.indexOf(cur) ? 1 : -1);
      else setDir(0);
      return k;
    });
  };
  const hide = () => {
    if (closeT.current) clearTimeout(closeT.current);
    closeT.current = setTimeout(() => setOpen(null), 160);
  };

  // close on route change / Escape / click outside
  useEffect(() => {
    setOpen(null);
    setDrawer(false);
  }, [path]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && (setOpen(null), setDrawer(false));
    const click = (e: MouseEvent) => navRef.current && !navRef.current.contains(e.target as Node) && setOpen(null);
    window.addEventListener("keydown", key);
    window.addEventListener("mousedown", click);
    return () => {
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

  const wrap = fixed ? "fixed left-1/2 z-[70] w-[min(1240px,96vw)] -translate-x-1/2 " + (offset ? "top-12" : "top-4") : "sticky top-3 z-[70] mx-auto w-[min(1180px,94vw)] pt-3";

  return (
    <header ref={navRef} className={wrap} onMouseLeave={hide} data-testid="mega-nav">
      <nav className="relative flex items-center justify-between gap-2 rounded-full bg-gradient-to-b from-[#5A1A2B] to-[#3A0F1B] py-2 pl-3 pr-2 sm:pl-6 shadow-[0_10px_40px_-10px_rgba(90,18,32,0.7)] ring-1 ring-[#D4B06A]/20" aria-label="Main">
        <Link href="/" aria-label="GeetVastra home" className="shrink-0">
          <Logo />
        </Link>
        <ul className="hidden items-center gap-0.5 lg:flex">
          {ITEMS.map((it) => {
            const active = isActive(path, it);
            const hot = open === it.key;
            const cls = "relative z-10 flex items-center gap-1 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors " + (active ? "text-[#3A0F1B]" : hot ? "text-white" : "text-white/80 hover:text-white");
            return (
              <li key={it.key} className="relative" onMouseEnter={() => (it.panel ? show(it.key) : hide())}>
                {it.panel ? (
                  <span className={cls}>
                    {it.href ? (
                      <Link href={it.href} onClick={() => setOpen(null)}>
                        {it.label}
                      </Link>
                    ) : (
                      <button type="button" onClick={() => (hot ? setOpen(null) : show(it.key))}>
                        {it.label}
                      </button>
                    )}
                    <button
                      type="button"
                      aria-expanded={hot}
                      aria-haspopup="true"
                      aria-label={`${it.label} menu`}
                      data-testid={`nav-${it.key}`}
                      onClick={() => (hot ? setOpen(null) : show(it.key))}
                      className="grid"
                    >
                      <motion.span animate={{ rotate: hot ? 180 : 0 }} transition={{ duration: 0.2 }} className="grid">
                        <ChevronDown size={13} aria-hidden />
                      </motion.span>
                    </button>
                  </span>
                ) : (
                  <Link href={it.href!} className={cls}>
                    {it.key === "sale" && menu.sale && <Zap size={12} className="fill-current text-[#D4B06A]" aria-hidden />}
                    {it.label}
                  </Link>
                )}
                {active && <motion.span layoutId="mega-pill" className="absolute inset-0 rounded-full bg-[#D4B06A]" transition={{ type: "spring", damping: 26, stiffness: 320 }} />}
                {!active && hot && <motion.span layoutId="mega-hover" className="absolute inset-0 rounded-full bg-white/10" transition={{ type: "spring", damping: 30, stiffness: 400 }} />}
              </li>
            );
          })}
        </ul>
        <div className="flex items-center gap-1.5">
          <HeaderActions user={user} />
          <button onClick={() => setDrawer(true)} className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white lg:hidden" aria-label="Open menu" data-testid="nav-burger">
            <Menu size={18} aria-hidden />
          </button>
        </div>
      </nav>

      {/* desktop dropdown: one panel that morphs between menus */}
      <AnimatePresence>
        {open && (
          <motion.div
            key="panel"
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onMouseEnter={() => show(open)}
            className="absolute inset-x-0 top-full z-[71] hidden pt-3 lg:block"
          >
            <motion.div layout transition={{ type: "spring", damping: 30, stiffness: 300 }} className="mx-auto overflow-hidden rounded-[28px] bg-white text-[#2B1018] shadow-[0_30px_80px_-20px_rgba(74,14,26,0.45)] ring-1 ring-black/5" style={{ width: open === "shop" ? "100%" : 560 }}>
              <AnimatePresence mode="popLayout" initial={false} custom={dir}>
                <motion.div
                  key={open}
                  custom={dir}
                  initial={{ opacity: 0, x: dir * 40 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: dir * -40 }}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                  data-testid={`panel-${open}`}
                >
                  {open === "shop" && <ShopPanel menu={menu} />}
                  {open === "services" && <ListPanel title="Services" items={SERVICES} />}
                  {open === "help" && <ListPanel title="Help & policies" items={HELP} />}
                </motion.div>
              </AnimatePresence>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* mobile drawer: rendered on <body> so no bar or sticky parent can cover it */}
      {typeof document !== "undefined" &&
        createPortal(<AnimatePresence>{drawer && <Drawer menu={menu} user={user} onClose={() => setDrawer(false)} />}</AnimatePresence>, document.body)}
    </header>
  );
}

function Col({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.18em] text-[#A2918B]">{title}</p>
      <ul className="space-y-1.5">{children}</ul>
    </div>
  );
}

const linkCls = "group inline-flex items-center gap-1.5 text-sm text-[#3F2A2C] transition-colors hover:text-[#5A1A2B]";

function ShopPanel({ menu }: { menu: MenuData }) {
  return (
    <div className="grid grid-cols-[1fr_1fr_1fr_1fr_1.1fr] gap-8 p-8">
      <Col title="Categories">
        {menu.categories.map((c) => (
          <li key={c.slug}>
            <Link href={`/category/${c.slug}`} className={linkCls}>
              {c.name} <span className="text-xs text-[#A2918B]">{c.count}</span>
            </Link>
          </li>
        ))}
        <li>
          <Link href="/shop" className="inline-flex items-center gap-1 text-sm font-semibold text-[#5A1A2B]">
            Shop all <ArrowRight size={13} aria-hidden />
          </Link>
        </li>
      </Col>
      <Col title="Shop by">
        {SHOP_BY.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className={linkCls}>
              {l.label}
            </Link>
          </li>
        ))}
      </Col>
      <Col title="Occasion">
        {menu.occasions.map((o) => (
          <li key={o}>
            <Link href={occasionHref(o)} className={linkCls + " capitalize"}>
              {o}
            </Link>
          </li>
        ))}
      </Col>
      <Col title="Featured">
        {menu.featured.map((l) => (
          <li key={l.href + l.label}>
            <Link href={l.href} className={linkCls}>
              {l.label}
            </Link>
          </li>
        ))}
      </Col>
      <Link href={menu.sale ? "/sale" : "/appointments"} className="group relative flex flex-col justify-end overflow-hidden rounded-2xl bg-gradient-to-br from-[#5A1A2B] via-[#8E1240] to-[#3A0F1B] p-5 text-white">
        <span className="absolute -right-6 -top-6 h-28 w-28 rounded-full bg-[#D4B06A]/30 blur-2xl transition-transform duration-500 group-hover:scale-150" />
        <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#EBDDBF]">{menu.sale ? "Live now" : "Free service"}</span>
        <span className="mt-1 text-xl font-extrabold leading-tight">{menu.sale ? `${menu.sale.name}: up to ${menu.sale.percent}% off` : "Not sure of your size? Book a styling call"}</span>
        <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold">
          {menu.sale ? "Shop the sale" : "Book now"} <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" aria-hidden />
        </span>
      </Link>
    </div>
  );
}

function ListPanel({ title, items }: { title: string; items: Leaf[] }) {
  return (
    <div className="p-6">
      <p className="mb-3 px-3 text-[11px] font-bold uppercase tracking-[0.18em] text-[#A2918B]">{title}</p>
      <ul className="grid grid-cols-2 gap-1">
        {items.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="group flex items-start gap-3 rounded-2xl p-3 transition-colors hover:bg-[#F5ECE8]">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#F5ECE8] text-[#5A1A2B] transition-colors group-hover:bg-[#5A1A2B] group-hover:text-white">{l.icon}</span>
              <span>
                <span className="block text-sm font-semibold">{l.label}</span>
                {l.hint && <span className="block text-xs text-[#6E5C57]">{l.hint}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Drawer({ menu, user, onClose }: { menu: MenuData; user: HeaderUser; onClose: () => void }) {
  const [sec, setSec] = useState<string | null>("shop");
  const groups: { key: string; title: string; links: Leaf[] }[] = [
    { key: "shop", title: "Shop", links: [{ href: "/shop", label: "Shop all" }, ...menu.categories.map((c) => ({ href: `/category/${c.slug}`, label: c.name })), ...SHOP_BY] },
    { key: "occasion", title: "Occasion", links: menu.occasions.map((o) => ({ href: occasionHref(o), label: o })) },
    { key: "services", title: "Services", links: SERVICES },
    { key: "help", title: "Help", links: HELP },
  ];
  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-[200] bg-black/40 backdrop-blur-sm lg:hidden" />
      <motion.aside
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "spring", damping: 30, stiffness: 300 }}
        className="fixed inset-y-0 right-0 z-[201] flex w-[min(380px,88vw)] flex-col bg-[#3A0F1B] text-white lg:hidden"
        data-lenis-prevent
        data-testid="nav-drawer"
      >
        <div className="flex items-center justify-between p-4">
          <Logo />
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full bg-white/10" aria-label="Close menu">
            <X size={18} aria-hidden />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 pb-6">
          {[
            { href: "/", label: "Home" },
            { href: "/sale", label: menu.sale ? `Sale · ${menu.sale.percent}% off` : "Sale" },
            { href: "/journal", label: "Journal" },
          ].map((l) => (
            <Link key={l.href} href={l.href} className="block rounded-xl px-3 py-3 text-base font-semibold hover:bg-white/10">
              {l.label}
            </Link>
          ))}
          {groups
            .filter((g) => g.links.length)
            .map((g) => (
              <div key={g.key} className="border-t border-white/10">
                <button onClick={() => setSec(sec === g.key ? null : g.key)} className="flex w-full items-center justify-between px-3 py-3 text-base font-semibold" aria-expanded={sec === g.key}>
                  {g.title}
                  <motion.span animate={{ rotate: sec === g.key ? 180 : 0 }}>
                    <ChevronDown size={16} aria-hidden />
                  </motion.span>
                </button>
                <AnimatePresence initial={false}>
                  {sec === g.key && (
                    <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }} className="overflow-hidden">
                      {g.links.map((l) => (
                        <li key={l.href + l.label}>
                          <Link href={l.href} className="block rounded-lg px-5 py-2 text-sm capitalize text-white/80 hover:bg-white/10 hover:text-white">
                            {l.label}
                          </Link>
                        </li>
                      ))}
                    </motion.ul>
                  )}
                </AnimatePresence>
              </div>
            ))}
          <div className="mt-2 border-t border-white/10 pt-3">
            <Link href="/wishlist" className="block rounded-xl px-3 py-2.5 text-sm hover:bg-white/10">
              Wishlist
            </Link>
            <Link href={user ? "/account" : "/login"} className="block rounded-xl px-3 py-2.5 text-sm hover:bg-white/10">
              {user ? "My account" : "Log in"}
            </Link>
          </div>
        </nav>
      </motion.aside>
    </>
  );
}
