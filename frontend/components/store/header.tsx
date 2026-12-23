"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ShoppingCart } from "lucide-react";
import Link from "next/link";
import { useCart } from "@/components/cart";
import { SearchButton } from "./ui";

export type HeaderUser = { name: string; role: string } | null;

/** Search · wishlist · account · cart — shared by the home navbar and the inner-page header. */
export function HeaderActions({ user }: { user: HeaderUser }) {
  const { count, setOpen } = useCart();
  const staff = user && user.role !== "customer";
  return (
    <div className="flex items-center gap-1 sm:gap-1.5">
      <SearchButton />
      <Link href="/wishlist" aria-label="Wishlist" className="hidden h-9 w-9 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:grid">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.8 4.5c2.1 0 3.5 1.1 4.2 2.3.7-1.2 2.1-2.3 4.2-2.3 3.8 0 5.9 3.9 4.4 7.3C19.5 16.4 12 21 12 21z" />
        </svg>
      </Link>
      {/* the admin panel is a separate app on the same domain: staff reach it with a full page load */}
      <a
        href={staff ? "/admin" : user ? "/account" : "/login"}
        data-testid="account-link"
        aria-label={user ? "Your account" : "Log in"}
        className="hidden h-9 min-w-9 place-items-center rounded-full bg-white/10 px-2 text-xs font-bold text-white hover:bg-white/20 sm:grid"
        title={user ? user.name || "Your account" : "Log in"}
      >
        {user?.name ? (
          user.name.slice(0, 1).toUpperCase()
        ) : (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
          </svg>
        )}
      </a>
      <button
        onClick={() => setOpen(true)}
        aria-label={`Cart, ${count} item${count === 1 ? "" : "s"}`}
        data-testid="cart-button"
        className="relative grid h-9 w-9 place-items-center rounded-full bg-[#D4B06A] text-[#3A0F1B] transition-colors hover:bg-[#E2C587]"
      >
        <ShoppingCart size={17} strokeWidth={2.2} aria-hidden />
        <AnimatePresence>
          {count > 0 && (
            <motion.span
              key={count}
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.4, opacity: 0 }}
              transition={{ type: "spring", stiffness: 500, damping: 22 }}
              className="absolute -right-1.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#F6EFE4] px-1 text-[10px] font-bold leading-none text-[#5A1A2B] shadow ring-2 ring-[#5A1A2B]"
              data-testid="cart-count"
            >
              {count > 99 ? "99+" : count}
            </motion.span>
          )}
        </AnimatePresence>
      </button>
    </div>
  );
}
