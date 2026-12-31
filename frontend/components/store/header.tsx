"use client";

import { Heart, ShoppingBag, UserRound } from "lucide-react";
import Link from "next/link";
import { useCart } from "@/components/cart";
import { SearchButton } from "./ui";

export type HeaderUser = { name: string; role: string } | null;
export const iconBtn = "relative grid h-10 w-10 place-items-center transition-opacity hover:opacity-60";

/** Search, wishlist, account and cart. Icons take the header's text colour. */
export function HeaderActions({ user }: { user: HeaderUser }) {
  const { count, setOpen } = useCart();
  const staff = user && user.role !== "customer";
  return (
    <div className="-mr-2.5 flex items-center justify-end">
      <SearchButton />
      <Link href="/wishlist" aria-label="Wishlist" className={iconBtn + " max-md:hidden"}>
        <Heart size={20} strokeWidth={1.5} aria-hidden />
      </Link>
      {/* the admin panel is a separate app on the same domain: staff reach it with a full page load */}
      <a href={staff ? "/admin" : user ? "/account" : "/login"} data-testid="account-link" aria-label={user ? "Your account" : "Log in"} title={user ? user.name || "Your account" : "Log in"} className={iconBtn + " max-md:hidden"}>
        <UserRound size={20} strokeWidth={1.5} aria-hidden />
      </a>
      <button onClick={() => setOpen(true)} aria-label={`Cart, ${count} item${count === 1 ? "" : "s"}`} data-testid="cart-button" className={iconBtn}>
        <ShoppingBag size={20} strokeWidth={1.5} aria-hidden />
        {count > 0 && (
          <span key={count} data-testid="cart-count" className="absolute right-0.5 top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-wine px-1 text-[11px] font-semibold leading-none text-white">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>
    </div>
  );
}
