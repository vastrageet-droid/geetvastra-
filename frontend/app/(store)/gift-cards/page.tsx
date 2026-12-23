import { Gift, Repeat, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import { BuyGiftCard, GiftBalance } from "@/components/store/gift-cards";
import { getUser } from "@/lib/auth";
import { razorpayOn } from "@/lib/razorpay";

export const metadata: Metadata = {
  title: "Gift cards — GeetVastra",
  description: "Send a GeetVastra gift card by WhatsApp or email. Valid for 12 months on suits, sharara sets, anarkalis and accessories.",
  alternates: { canonical: "/gift-cards" },
};

export default async function Page() {
  const u = await getUser();
  return (
    <div className="mx-auto mt-10 grid max-w-6xl gap-10 md:grid-cols-[1fr_480px]">
      <div>
        <p className="eyebrow">For weddings, birthdays and Karva Chauth</p>
        <h1 className="mt-3 text-5xl font-extrabold tracking-tight md:text-6xl">
          Give the <span className="grad">perfect fit.</span>
        </h1>
        <p className="mt-4 max-w-lg text-[#58423F]">Not sure of their size or style? A GeetVastra gift card lets them choose, and we stitch it to their measurements.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {(
            [
              [Gift, "Sent instantly", "By WhatsApp or email, with your message."],
              [Repeat, "Use it in parts", "The balance carries over to the next order."],
              [Sparkles, "Valid 12 months", "On everything in the store, sale included."],
            ] as const
          ).map(([Icon, t, d]) => (
            <div key={t} className="rounded-2xl bg-white p-4">
              <Icon size={20} className="text-[#5A1A2B]" aria-hidden />
              <p className="mt-2 font-semibold">{t}</p>
              <p className="text-sm text-[#6E5C57]">{d}</p>
            </div>
          ))}
        </div>
        <div className="card mt-8 max-w-md">
          <p className="mb-2 font-bold">Have a gift card? Check its balance</p>
          <GiftBalance />
        </div>
      </div>
      <BuyGiftCard loggedIn={!!u} gateway={await razorpayOn()} />
    </div>
  );
}
