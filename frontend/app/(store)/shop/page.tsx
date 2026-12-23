import type { Metadata } from "next";
import { Suspense } from "react";
import { ProductListing } from "@/components/store/listing";

export const metadata: Metadata = { title: "Shop all suits — GeetVastra", description: "Shop salwar suits, sharara sets, anarkalis and palazzo sets, made to your size with free custom fitting." };

export default async function ShopPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  return (
    <>
      <p className="eyebrow mt-6">The full rail</p>
      <h1 className="mt-2 text-4xl font-extrabold tracking-tight md:text-6xl">
        Shop <span className="grad">all suits</span>
      </h1>
      <Suspense>
        <ProductListing sp={sp} base="/shop" />
      </Suspense>
    </>
  );
}
