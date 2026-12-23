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
      <p className="eyebrow mt-6">{sale ? sale.name : "Marked down"}</p>
      <h1 className="mt-2 text-4xl font-extrabold tracking-tight md:text-6xl">
        {sale ? (
          <>
            Up to <span className="grad">{sale.percent}% off</span>
          </>
        ) : (
          <>
            The <span className="grad">sale</span> edit
          </>
        )}
      </h1>
      {sale && (
        <p className="mt-3 inline-flex rounded-full bg-[#F5ECE8] px-4 py-1.5 text-sm font-semibold text-[#5A1A2B]">
          <Countdown to={sale.endsAt.toISOString()} />
        </p>
      )}
      <Suspense>
        <ProductListing sp={{ sort: "discount", ...sp, sale: "1" }} base="/sale" />
      </Suspense>
    </>
  );
}
