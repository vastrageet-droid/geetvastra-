import type { Metadata } from "next";
import { Suspense } from "react";
import { Countdown } from "@/components/store/announce";
import { PageHead } from "@/components/store/page-head";
import { ProductListing } from "@/components/store/listing";
import { liveSale } from "@/lib/sales";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sale — GeetVastra", description: "Salwar suits, sharara sets and anarkalis on sale. Made to your size, free custom fitting.", alternates: { canonical: "/sale" } };

export default async function SalePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [sp, sale] = await Promise.all([searchParams, liveSale()]);
  return (
    <>
      <PageHead title={sale ? `Up to ${sale.percent}% off` : "The sale edit"} image="/images/people/w-dance.webp">
      {sale && (
        <p className="mt-4 inline-flex bg-white px-4 py-1.5 text-sm font-semibold text-wine">
          <Countdown to={sale.endsAt.toISOString()} />
        </p>
      )}
      </PageHead>
      <Suspense>
        <ProductListing sp={{ sort: "discount", ...sp, sale: "1" }} base="/sale" />
      </Suspense>
    </>
  );
}
