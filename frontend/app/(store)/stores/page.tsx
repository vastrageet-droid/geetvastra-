import { ArrowRight, Clock, MapPin, Phone, Video } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/store/page-head";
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
    <>
    <PageHead title="Come by for a fitting" text="Try fabrics in person, get measured by our masters and plan wedding looks with a stylist. Walk in, or book a slot so someone is ready for you." image="/images/people/w-laugh.webp" />
    <div className="mx-auto max-w-6xl">
      {ld.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />}
      <div className="grid gap-4 md:grid-cols-2" data-testid="store-list">
        {stores.map((x) => (
          <div key={x.id} className="card">
            <p className="text-xl font-semibold">{x.name}</p>
            <p className="mt-2 flex items-start gap-2 text-sm text-soft">
              <MapPin size={16} className="mt-0.5 shrink-0 text-wine" aria-hidden />
              <span>
                {x.address}
                <br />
                {x.city}
              </span>
            </p>
            {x.hours && (
              <p className="mt-1.5 flex items-center gap-2 text-sm text-soft">
                <Clock size={16} className="text-wine" aria-hidden /> {x.hours}
              </p>
            )}
            {x.phone && (
              <p className="mt-1.5 flex items-center gap-2 text-sm">
                <Phone size={16} className="text-wine" aria-hidden />
                <a href={`tel:${x.phone.replace(/\s/g, "")}`} className="font-semibold hover:text-wine">
                  {x.phone}
                </a>
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href="/appointments" className="btn-pink !py-2 text-sm">
                Book a visit
              </Link>
              {x.mapUrl && (
                <a href={x.mapUrl} target="_blank" rel="noopener noreferrer" className="border border-line px-4 py-2 text-sm font-semibold hover:bg-white">
                  Directions
                </a>
              )}
            </div>
          </div>
        ))}
        <div className="card flex flex-col justify-between bg-wine text-white">
          <div>
            <Video size={24} className="text-white" aria-hidden />
            <p className="mt-3 text-xl font-semibold">Not near a studio?</p>
            <p className="mt-1 text-sm text-white/70">Our stylists measure you and plan your look over a free 30-minute video call, anywhere in India or abroad.</p>
          </div>
          <Link href="/appointments" className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-white underline underline-offset-4">
            Book a video call <ArrowRight size={14} aria-hidden />
          </Link>
        </div>
      </div>
    </div>
    </>
  );
}
