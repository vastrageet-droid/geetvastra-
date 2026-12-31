import type { Metadata } from "next";
import Link from "next/link";
import { PageTracker, ProductCard } from "@/components/store/ui";
import { GuestWishlist } from "@/components/store/extras";
import { wishlist } from "@/lib/loaders";

export const metadata: Metadata = { title: "Wishlist — GeetVastra", robots: { index: false } };

export default async function Page() {
  const ordered = await wishlist();
  if (!ordered)
    return (
      <div className="mx-auto max-w-7xl">
        <PageTracker />
        <h1 className="mt-6 text-[2rem] md:text-[2.75rem]">
          Your wishlist
        </h1>
        <GuestWishlist />
      </div>
    );
  return (
    <div className="mx-auto max-w-7xl">
      <PageTracker />
      <h1 className="mt-6 text-[2rem] md:text-[2.75rem]">
        Your wishlist
      </h1>
      <p className="mt-2 text-sm text-soft">{ordered.length} saved piece{ordered.length === 1 ? "" : "s"}</p>
      {ordered.length === 0 ? (
        <div className="card mt-8 text-center">
          <p className="text-lg font-semibold">Nothing saved yet.</p>
          <p className="mt-1 text-sm text-soft">Tap the heart on any suit to keep it here.</p>
          <Link href="/shop" className="btn-pink mt-5">
            Explore suits
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-x-5 gap-y-9 md:grid-cols-3 lg:grid-cols-4">
          {ordered.map((p, i) => (
            <ProductCard key={p.id} p={p} wished i={i} />
          ))}
        </div>
      )}
    </div>
  );
}
