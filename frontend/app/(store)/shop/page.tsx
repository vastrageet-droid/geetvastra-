import type { Metadata } from "next";
import { Suspense } from "react";
import { ProductListing } from "@/components/store/listing";
import { PageHead } from "@/components/store/page-head";
import { OCCASION_BANNERS } from "@gv/shared/photos";

const one = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v);

export const metadata: Metadata = { title: "Shop all suits — GeetVastra", description: "Shop salwar suits, sharara sets, anarkalis and palazzo sets, made to your size with free custom fitting." };

export default async function ShopPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  return (
    <>
      <PageHead title={one(sp.occasion) ? `${one(sp.occasion)} suits` : "Shop all suits"} text="Made in XS to 3XL, or to your own measurements at the same price." image={OCCASION_BANNERS[one(sp.occasion) ?? ""] ?? "/images/people/w-friends.webp"} />
      <Suspense>
        <ProductListing sp={sp} base="/shop" />
      </Suspense>
    </>
  );
}
