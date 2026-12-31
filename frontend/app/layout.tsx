import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { Anek_Latin, Gotu } from "next/font/google";
import { CartProvider } from "@/components/cart";
import { SmoothScroll } from "@/components/smooth-scroll";
import { NavProgress } from "@/components/loader";
import { Suspense } from "react";
import "./globals.css";

// Both from Ek Type, an Indian foundry: Gotu for headings, Anek Latin for everything else.
const gotu = Gotu({ subsets: ["latin"], variable: "--font-gotu", weight: "400" });
const anek = Anek_Latin({ subsets: ["latin"], variable: "--font-anek" });

export const viewport: Viewport = { themeColor: "#FFFFFF" };

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  applicationName: "GeetVastra",
  title: "GeetVastra — Designer Salwar Suits, Sharara & Anarkali Sets",
  description:
    "Couture salwar suits, sharara sets, anarkalis and palazzo sets with gota, dabka and chikankari work. Made to your size, with free custom fitting and video styling calls.",
  openGraph: {
    title: "GeetVastra — Suits that fit like yours",
    description: "Designer salwar suits made to order in your size, shipped across India.",
    type: "website",
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "ClothingStore",
  name: "GeetVastra",
  description: "Designer salwar suits, sharara sets and anarkalis, made to order.",
  priceRange: "₹₹₹",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Every page renders per request so the Content-Security-Policy nonce from proxy.ts can be applied.
  await connection();
  return (
    <html lang="en" className={`${gotu.variable} ${anek.variable}`} suppressHydrationWarning>
      <body className="font-sans" suppressHydrationWarning>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
        <CartProvider>
          <Suspense fallback={null}>
            <NavProgress />
          </Suspense>
          <SmoothScroll>{children}</SmoothScroll>
        </CartProvider>
      </body>
    </html>
  );
}
