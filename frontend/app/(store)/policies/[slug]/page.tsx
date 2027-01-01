import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { inr } from "@/lib/data";
import { getSettings } from "@/lib/store";
import { SizeChart } from "@/components/store/size";

const POLICIES: Record<string, { title: string; body: [string, string][] }> = {
  shipping: {
    title: "Shipping policy",
    body: [
      ["Dispatch", "Ready-to-ship pieces leave within 2 working days. Made-to-order suits are stitched in 7–12 days (the exact time is shown on each product), and wedding pieces in up to 15 days."],
      ["Delivery time", "Metro cities: 3–5 days. Rest of India: 5–8 days. Once your order ships, its tracking number appears in My orders."],
      ["Charges", "Free shipping on orders above {freeAbove}. Below that, a flat {fee} applies."],
      ["Cash on delivery", "COD is available on most pincodes. Please keep the exact amount ready."],
    ],
  },
  returns: {
    title: "Returns & exchanges",
    body: [
      ["{days}-day window", "Unworn pieces in standard sizes, with tags intact, can be returned or exchanged within {days} days of delivery."],
      ["Size exchange", "If a standard size doesn't fit, we exchange it for another size once, free of charge."],
      ["Custom-fit pieces", "Suits made to your own measurements can't be returned, but we alter them for free if the fit is off from the measurements you gave us."],
      ["Not returnable", "Earrings and other jewellery can't be returned for hygiene reasons."],
      ["Refunds", "Refunds reach the original payment method within 5–7 working days of the return passing quality check. COD orders are refunded by bank transfer."],
      ["How to start", "Open the order under My account → My orders and choose “Return or exchange”. We arrange a free pickup within 2 working days. You can follow the request under My account → Returns."],
    ],
  },
  privacy: {
    title: "Privacy policy",
    body: [
      ["What we collect", "Your mobile number (verified by a one-time code), name, optional email and delivery address to fulfil orders, and anonymous page-view events to improve the store. If you join our new-collection list, we keep your mobile number (and email, if you give one) for those messages."],
      ["Login", "One-time codes are sent through Google Firebase Authentication, which processes your mobile number only to deliver and check the code."],
      ["What we don't do", "We never sell your data. Payment details are handled by our payment partner and never stored on our servers."],
      ["Cookies & device storage", "We use essential cookies to keep you signed in. Your cart, guest wishlist, recently viewed items and last pincode are kept in your browser until you log in or clear them."],
      ["Your rights", "You can delete your account yourself from My account. Orders are kept for tax records but are no longer linked to you. Write to us to export your data."],
    ],
  },
  terms: {
    title: "Terms of service",
    body: [
      ["Products", "Hand embroidery has small irregularities that are a mark of the craft, not a defect. Colours may vary slightly from screen to fabric."],
      ["Made to order", "Most pieces are stitched after you order. Once stitching starts (usually 24 hours after the order), the order can no longer be cancelled."],
      ["Pricing", "Prices are in INR and inclusive of taxes. We may cancel an order placed at an obviously wrong price and refund you in full."],
      ["Accounts", "You sign in with a one-time code sent to your mobile. Keep your phone secure and never share the code. We may suspend accounts used for fraud."],
    ],
  },
  "size-guide": {
    title: "Size guide",
    body: [
      ["How to read the chart", "The chart lists body measurements, not garment measurements. We add the right ease when we stitch, so pick the size closest to your body."],
      ["Between two sizes?", "Pick the larger size, or choose Custom on the product page and enter your own measurements. Custom fitting costs nothing extra."],
      ["How to measure", "Bust: around the fullest part. Waist: around the natural waist. Hip: around the fullest part. Shoulder: tip to tip across the back. Keep the tape snug, not tight."],
      ["Lengths", "Kurta length, sleeve length and bottom length can be changed on any made-to-order piece. Add them in the Custom form or in the note."],
    ],
  },
  faq: {
    title: "FAQs",
    body: [
      ["How long will my order take?", "Ready-to-ship pieces leave in 2 working days. Made-to-order suits take 7–12 days to stitch, plus 3–5 days in transit. The product page shows the expected dispatch date."],
      ["Can I get a suit in my own measurements?", "Yes. Choose Custom in the size selector and enter your measurements. It costs nothing extra. You can also book a video call and we will measure with you."],
      ["Can I change the sleeves, neckline or length?", "Yes, on any made-to-order piece. Add the change in the note on the product page, or message us on WhatsApp before we start stitching."],
      ["Do you sell the suit without the dupatta?", "Write it in the note and we will confirm the price on WhatsApp. Most sets look best with their matching dupatta."],
      ["Is cash on delivery available?", "Yes, on most pincodes. Check your pincode on the product page."],
      ["Can I return or exchange?", "Standard sizes can be returned or exchanged within {days} days. Custom-fit pieces are altered free if the fit is off. See Returns & exchanges."],
      ["Can I visit or talk to a stylist?", "Yes. Book a video call or a store visit on the Appointments page."],
      ["Do you ship outside India?", "Write to us on WhatsApp for an international shipping quote."],
    ],
  },
};

type P = { params: Promise<{ slug: string }> };


export async function generateMetadata({ params }: P): Promise<Metadata> {
  const p = POLICIES[(await params).slug];
  return p ? { title: `${p.title} — GeetVastra` } : {};
}

export default async function Page({ params }: P) {
  const { slug } = await params;
  const raw = POLICIES[slug];
  if (!raw) notFound();
  const { returns, shipping } = await getSettings();
  const fill = (s: string) => s.replaceAll("{days}", String(returns.days)).replaceAll("{freeAbove}", inr(shipping.freeAbove)).replaceAll("{fee}", inr(shipping.fee));
  const p = { ...raw, body: raw.body.map(([h, b]) => [fill(h), fill(b)] as [string, string]) };
  return (
    <div className="mx-auto mt-10 grid max-w-5xl gap-10 md:grid-cols-[200px_1fr]">
      <nav className="space-y-1 text-sm">
        {Object.entries(POLICIES).map(([k, v]) => (
          <Link key={k} href={`/policies/${k}`} className={`block px-3 py-2 ${k === slug ? "border-l border-wine text-wine" : "text-soft hover:text-ink"}`}>
            {v.title}
          </Link>
        ))}
      </nav>
      <article>
        <h1 className="text-[2rem] md:text-[2.75rem]">{p.title}</h1>
        {slug === "size-guide" && (
          <div className="mt-6">
            <SizeChart />
          </div>
        )}
        <div className="mt-8 space-y-6">
          {p.body.map(([h, t]) => (
            <section key={h}>
              <h2 className="text-2xl">{h}</h2>
              <p className="mt-1 text-soft">{t}</p>
            </section>
          ))}
        </div>
      </article>
    </div>
  );
}
