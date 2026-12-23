import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Our story — GeetVastra", description: "GeetVastra designs and stitches couture salwar suits in-house, made to order in your size by our own karigars." };

const STATS = [
  ["40+", "karigars in our atelier"],
  ["7", "standard sizes + custom"],
  ["7–12 days", "made to order"],
  ["₹0", "for custom fitting"],
];

export default function Page() {
  return (
    <div className="mx-auto max-w-4xl">
      <p className="eyebrow mt-10">Our story</p>
      <h1 className="mt-3 text-5xl font-extrabold tracking-tight md:text-6xl">
        Stitched by hand, <span className="grad">made for you.</span>
      </h1>
      <p className="mt-6 text-lg leading-relaxed text-[#58423F]">
        GeetVastra began with a simple idea: a suit should fit the woman, not the other way round. Every piece is cut and embroidered in our own atelier by karigars
        who know gota patti, dabka, zardozi, chikankari and phulkari by hand, and every order is stitched to your size, or to your own measurements at no extra cost.
      </p>
      <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-4">
        {STATS.map(([n, l]) => (
          <div key={l} className="card text-center">
            <p className="text-3xl font-extrabold">{n}</p>
            <p className="mt-1 text-xs text-[#6E5C57]">{l}</p>
          </div>
        ))}
      </div>
      <div className="mt-12 space-y-6 text-[#58423F]">
        <h2 className="text-2xl font-bold text-[#2B1018]">How we work</h2>
        <p>Each suit is checked for fit, finishing and embroidery before it leaves the atelier. If a piece doesn&apos;t meet the bar, it goes back to the karigar, not to you.</p>
        <p>Not sure about your size or the right colour for a function? Book a free video call and our stylist will guide you, measure with you and help plan the full look.</p>
        <p>We ship in a cotton pouch and a recyclable box, and every order includes care instructions so your suit lasts for years.</p>
      </div>
      <Link href="/shop" className="btn-pink mt-10">
        Shop the collection <span className="knob"><ArrowRight size={15} strokeWidth={2.5} /></span>
      </Link>
    </div>
  );
}
