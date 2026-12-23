import { ArrowRight, Clock, MapPin, Phone, Video } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { listStores } from "@/lib/stores";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Stores & studio visits — GeetVastra",
  description: "Visit a GeetVastra studio for fittings, measurements and bridal styling, or book a free video call from anywhere.",
  alternates: { canonical: "/stores" },
};

export default async function Page() {
  const stores = await listStores();
  const ld = stores.map((x) => ({
    "@context": "https://schema.org",
    "@type": "ClothingStore",
    name: x.name,
    address: { "@type": "PostalAddress", streetAddress: x.address, addressLocality: x.city, addressCountry: "IN" },
    ...(x.phone ? { telephone: x.phone } : {}),
    ...(x.hours ? { openingHours: x.hours } : {}),
  }));
  return (
    <div className="mx-auto mt-10 max-w-6xl">
      {ld.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />}
      <p className="eyebrow">Find us</p>
      <h1 className="mt-3 text-5xl font-extrabold tracking-tight md:text-6xl">
        Come by for a <span className="grad">fitting.</span>
      </h1>
      <p className="mt-4 max-w-xl text-[#58423F]">Try fabrics in person, get measured by our masters and plan wedding looks with a stylist. Walk in, or book a slot so someone is ready for you.</p>
      <div className="mt-8 grid gap-4 md:grid-cols-2" data-testid="store-list">
        {stores.map((x) => (
          <div key={x.id} className="card">
            <p className="text-xl font-bold">{x.name}</p>
            <p className="mt-2 flex items-start gap-2 text-sm text-[#58423F]">
              <MapPin size={16} className="mt-0.5 shrink-0 text-[#5A1A2B]" aria-hidden />
              <span>
                {x.address}
                <br />
                {x.city}
              </span>
            </p>
            {x.hours && (
              <p className="mt-1.5 flex items-center gap-2 text-sm text-[#58423F]">
                <Clock size={16} className="text-[#5A1A2B]" aria-hidden /> {x.hours}
              </p>
            )}
            {x.phone && (
              <p className="mt-1.5 flex items-center gap-2 text-sm">
                <Phone size={16} className="text-[#5A1A2B]" aria-hidden />
                <a href={`tel:${x.phone.replace(/\s/g, "")}`} className="font-semibold hover:text-[#5A1A2B]">
                  {x.phone}
                </a>
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href="/appointments" className="btn-pink !py-2 text-sm">
                Book a visit <span className="knob"><ArrowRight size={14} strokeWidth={2.5} /></span>
              </Link>
              {x.mapUrl && (
                <a href={x.mapUrl} target="_blank" rel="noopener noreferrer" className="rounded-full border border-black/15 px-4 py-2 text-sm font-semibold hover:bg-white">
                  Directions
                </a>
              )}
            </div>
          </div>
        ))}
        <div className="card flex flex-col justify-between bg-[#2B1018] text-white">
          <div>
            <Video size={24} className="text-[#D4B06A]" aria-hidden />
            <p className="mt-3 text-xl font-bold">Not near a studio?</p>
            <p className="mt-1 text-sm text-white/70">Our stylists measure you and plan your look over a free 30-minute video call, anywhere in India or abroad.</p>
          </div>
          <Link href="/appointments" className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-[#D4B06A]">
            Book a video call <ArrowRight size={14} aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  );
}
