import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PageHead } from "@/components/store/page-head";

export const metadata: Metadata = { title: "Our story — GeetVastra", description: "GeetVastra designs and stitches couture salwar suits in-house, made to order in your size by our own karigars." };

const STATS = [
  ["40+", "karigars in our atelier"],
  ["7", "standard sizes + custom"],
  ["7–12 days", "made to order"],
  ["₹0", "for custom fitting"],
];

export default function Page() {
  return (
    <>
    <PageHead title="Stitched by hand, made for you." image="/images/people/w-blue.webp" />
    <div className="mx-auto max-w-6xl">
      <p className="max-w-4xl font-display text-[1.5rem] leading-snug text-wine md:text-[2.1rem]">
        GeetVastra began with a simple idea: a suit should fit the woman, not the other way round. Every piece is cut and embroidered in our own atelier by karigars
        who know gota patti, dabka, zardozi, chikankari and phulkari by hand, and every order is stitched to your size, or to your own measurements at no extra cost.
      </p>
      <div className="mt-14 grid grid-cols-2 gap-8 md:grid-cols-4">
        {STATS.map(([n, l]) => (
          <div key={l} className="border-t border-wine pt-4">
            <p className="font-display text-[2.2rem]">{n}</p>
            <p className="mt-1 text-soft">{l}</p>
          </div>
        ))}
      </div>
      <div className="mt-16 grid items-center gap-10 md:mt-24 md:grid-cols-2 md:gap-[6vw]">
        <div className="relative aspect-[4/5] overflow-hidden bg-mist">
          <Image src="/images/people/close.webp" alt="" fill sizes="(max-width: 767px) 100vw, 45vw" className="object-cover" />
        </div>
      <div className="space-y-6 text-soft">
        <h2 className="text-[2.4rem] text-ink md:text-[3.25rem]">How we work</h2>
        <p>Each suit is checked for fit, finishing and embroidery before it leaves the atelier. If a piece doesn&apos;t meet the bar, it goes back to the karigar, not to you.</p>
        <p>Not sure about your size or the right colour for a function? Book a free video call and our stylist will guide you, measure with you and help plan the full look.</p>
        <p>We ship in a cotton pouch and a recyclable box, and every order includes care instructions so your suit lasts for years.</p>
        <Link href="/shop" className="btn-pink">
          Shop the collection
        </Link>
      </div>
      </div>
    </div>
    </>
  );
}
