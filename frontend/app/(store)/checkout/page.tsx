import type { Metadata } from "next";
import { CheckoutForm } from "@/components/store/checkout";
import { checkout } from "@/lib/loaders";
import { otpMode, prettyPhone } from "@/lib/otp";

export const metadata: Metadata = { title: "Checkout — GeetVastra", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ coupon?: string }> }) {
  const [{ user: u, addresses }, sp] = await Promise.all([checkout(), searchParams]);
  return (
    <>
      <h1 className="mt-6 text-[2rem] md:text-[2.75rem]">
        Secure checkout
      </h1>
      <CheckoutForm key={u?.id ?? "guest"} user={u ? { email: u.email, name: u.name, phone: u.phone ? prettyPhone(u.phone) : null } : null} otp={otpMode()} addresses={addresses} initialCoupon={sp.coupon ?? null} />
    </>
  );
}
