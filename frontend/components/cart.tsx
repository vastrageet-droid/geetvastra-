"use client";

import { Cloth } from "@gv/shared/ui/product-art";
import { X } from "lucide-react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { inr } from "@/lib/data";
import Link from "next/link";
import { track } from "@/lib/track";

export type CartItem = {
  key: string;
  /** product slug — prices are re-checked on the server at checkout */
  slug: string;
  variant?: string | null;
  bundle?: string | null;
  image?: string | null;
  name: string;
  line?: string;
  price: number;
  color: string;
  border?: string;
  qty: number;
};

type Ctx = {
  items: CartItem[];
  count: number;
  subtotal: number;
  open: boolean;
  ready: boolean;
  setOpen: (v: boolean) => void;
  add: (item: NewItem, opts?: { silent?: boolean; qty?: number }) => void;
  addMany: (items: NewItem[], message?: string) => void;
  clear: () => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  /** Change the size/variant of a line (merges with an identical line). */
  setVariant: (key: string, variant: string) => void;
  toast: (msg: string) => void;
};

type NewItem = Omit<CartItem, "qty" | "key"> & { key?: string };
const keyOf = (it: NewItem) => it.key ?? [it.slug, it.variant, it.bundle].filter(Boolean).join("|");

const CartCtx = createContext<Ctx | null>(null);
export const useCart = () => {
  const c = useContext(CartCtx);
  if (!c) throw new Error("useCart outside CartProvider");
  return c;
};

const STORAGE = "geetvastra-bag";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [open, setOpen] = useState(false);
  const [toasts, setToasts] = useState<{ id: number; msg: string }[]>([]);

  // Load once, and only persist after loading — otherwise the first (empty) render
  // would overwrite the saved bag (Strict Mode runs effects twice in dev).
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE);
      if (raw) setItems((JSON.parse(raw) as CartItem[]).filter((x) => x.slug));
    } catch {}
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) localStorage.setItem(STORAGE, JSON.stringify(items));
  }, [items, loaded]);

  const toast = useCallback((msg: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2800);
  }, []);

  const merge = (list: CartItem[], it: NewItem, n = 1) => {
    const key = keyOf(it);
    const i = list.findIndex((x) => x.key === key);
    if (i === -1) return [...list, { ...it, key, qty: n }];
    const copy = [...list];
    copy[i] = { ...copy[i], qty: Math.min(10, copy[i].qty + n) };
    return copy;
  };

  const add: Ctx["add"] = useCallback(
    (it, opts) => {
      setItems((l) => merge(l, it, opts?.qty ?? 1));
      track("add_to_cart", { slug: it.slug });
      if (!opts?.silent) toast(`${it.name} added to your cart`);
    },
    [toast],
  );

  const addMany: Ctx["addMany"] = useCallback(
    (list, message) => {
      setItems((l) => list.reduce((acc, it) => merge(acc, it), l));
      toast(message ?? `${list.length} pieces added to your cart`);
    },
    [toast],
  );

  const setQty = (key: string, qty: number) =>
    setItems((l) => (qty <= 0 ? l.filter((x) => x.key !== key) : l.map((x) => (x.key === key ? { ...x, qty } : x))));
  const remove = (key: string) => setItems((l) => l.filter((x) => x.key !== key));
  const setVariant = useCallback(
    (key: string, variant: string) =>
      setItems((l) => {
        const it = l.find((x) => x.key === key);
        if (!it) return l;
        const base = (it.line ?? "").split(" · Size ")[0].split(" · Custom")[0];
        const next = { ...it, variant, line: `${base} · ${variant}`, key: [it.slug, variant, it.bundle].filter(Boolean).join("|") };
        const rest = l.filter((x) => x.key !== key);
        const dup = rest.find((x) => x.key === next.key);
        return dup ? rest.map((x) => (x === dup ? { ...x, qty: Math.min(10, x.qty + it.qty) } : x)) : l.map((x) => (x.key === key ? next : x));
      }),
    [],
  );
  const clear = useCallback(() => setItems([]), []);

  const count = items.reduce((s, x) => s + x.qty, 0);
  const subtotal = items.reduce((s, x) => s + x.qty * x.price, 0);

  const value = useMemo(
    () => ({ items, ready: loaded, count, subtotal, open, setOpen, add, addMany, setQty, remove, setVariant, toast, clear }),
    [items, loaded, count, subtotal, open, add, addMany, toast, clear, setVariant],
  );

  return (
    <CartCtx.Provider value={value}>
      {children}
      <CartDrawer />
      <div className="pointer-events-none fixed bottom-14 left-1/2 z-[90] flex -translate-x-1/2 flex-col items-center gap-2">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="bg-wine px-5 py-2.5 text-sm font-medium text-white"
            >
              {t.msg}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </CartCtx.Provider>
  );
}

function CartDrawer() {
  const { items, open, setOpen, setQty, remove, subtotal } = useContext(CartCtx)!;
  const shipping = subtotal > 0 && subtotal < 10000 ? 199 : 0;
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-[80] bg-ink/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
          />
          <motion.aside
            className="fixed right-0 top-0 z-[85] flex h-full w-full max-w-md flex-col bg-white text-ink"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.45, ease: [0.22, 0.8, 0.24, 1] }}
          >
            <div className="flex items-center justify-between border-b border-line px-6 py-5">
              <h2 className="text-2xl">Your cart</h2>
              <button onClick={() => setOpen(false)} className="-mr-2.5 grid h-10 w-10 place-items-center" aria-label="Close cart">
                <X size={22} strokeWidth={1.5} aria-hidden />
              </button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              {items.length === 0 && <p className="pt-10 text-center text-soft">Your cart is empty.</p>}
              <AnimatePresence initial={false}>
                {items.map((it) => (
                  <motion.div
                    key={it.key}
                    layout
                    initial={{ opacity: 0, x: 30 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -30, height: 0 }}
                    className="flex gap-4 border-b border-line pb-4"
                  >
                    <div className="relative h-24 w-[72px] shrink-0 overflow-hidden bg-mist">
                      {it.image ? <Image src={it.image} alt="" fill sizes="72px" unoptimized={it.image.startsWith("/uploads/")} className="object-cover" /> : <Cloth body={it.color} border={it.border ?? "#E6CC93"} />}
                    </div>
                    <div className="flex flex-1 flex-col">
                      <p className="font-semibold text-ink">{it.name}</p>
                      {it.line && <p className="text-xs text-soft">{it.line}</p>}
                      <div className="mt-auto flex items-center justify-between">
                        <div className="flex items-center gap-1 border border-line text-sm">
                          <button onClick={() => setQty(it.key, it.qty - 1)} className="h-8 w-8" aria-label="Decrease">−</button>
                          <span className="w-4 text-center">{it.qty}</span>
                          <button onClick={() => setQty(it.key, it.qty + 1)} className="h-8 w-8" aria-label="Increase">+</button>
                        </div>
                        <p className="font-semibold">{inr(it.price * it.qty)}</p>
                      </div>
                    </div>
                    <button onClick={() => remove(it.key)} className="self-start text-soft hover:text-wine" aria-label={`Remove ${it.name}`}>
                      <X size={16} aria-hidden />
                    </button>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
            <div className="space-y-2 border-t border-line px-6 py-5 text-sm">
              <div className="flex justify-between text-soft"><span>Subtotal</span><span>{inr(subtotal)}</span></div>
              <div className="flex justify-between text-soft"><span>Shipping</span><span>{shipping ? inr(shipping) : "Free"}</span></div>
              <div className="flex justify-between pt-1 text-lg font-semibold text-ink"><span>Total</span><span>{inr(subtotal + shipping)}</span></div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Link href="/cart" onClick={() => setOpen(false)} className="btn-line !px-3">
                  View cart
                </Link>
                <Link
                  href={items.length ? "/checkout" : "/shop"}
                  onClick={() => setOpen(false)}
                  className="btn-pink justify-center"
                >
                  {items.length ? "Checkout" : "Shop suits"}
                </Link>
              </div>
              <p className="pt-1 text-center text-xs text-soft">Final prices, coupons and shipping are confirmed at checkout.</p>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
