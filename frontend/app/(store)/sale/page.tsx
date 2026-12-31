import type { Metadata } from "next";
import { Suspense } from "react";
import { Countdown } from "@/components/store/announce";
import { ProductListing } from "@/components/store/listing";
import { liveSale } from "@/lib/sales";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sale — GeetVastra", description: "Salwar suits, sharara sets and anarkalis on sale. Made to your size, free custom fitting.", alternates: { canonical: "/sale" } };

export default async function SalePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [sp, sale] = await Promise.all([searchParams, liveSale()]);
  return (
    <>
      <h1 className="mt-2 text-[2rem] md:text-[2.75rem]">
        {sale ? (
          <>
            Up to {sale.percent}% off
          </>
        ) : (
          <>
            The sale edit
          </>
        )}
      </h1>
      {sale && (
        <p className="mt-3 inline-flex bg-mist px-4 py-1.5 text-sm font-semibold text-wine">
          <Countdown to={sale.endsAt.toISOString()} />
        </p>
      )}
      <Suspense>
        <ProductListing sp={{ sort: "discount", ...sp, sale: "1" }} base="/sale" />
      </Suspense>
    </>
  );
}
