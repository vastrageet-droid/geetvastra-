import type { Metadata } from "next";
import { asc, desc, eq } from "drizzle-orm";
import { CheckoutForm } from "@/components/store/checkout";
import { getUser } from "@/lib/auth";
import { getDb, schema as s } from "@/lib/db";
import { otpMode, prettyPhone } from "@/lib/otp";

export const metadata: Metadata = { title: "Checkout — GeetVastra", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ coupon?: string }> }) {
  const [u, sp] = await Promise.all([getUser(), searchParams]);
  const addresses = u ? await (await getDb()).select().from(s.addresses).where(eq(s.addresses.userId, u.id)).orderBy(desc(s.addresses.isDefault), asc(s.addresses.id)) : [];
  return (
    <>
      <h1 className="mt-6 text-4xl font-extrabold tracking-tight md:text-5xl">
        Secure <span className="grad">checkout</span>
      </h1>
      <CheckoutForm key={u?.id ?? "guest"} user={u ? { email: u.email, name: u.name, phone: u.phone ? prettyPhone(u.phone) : null } : null} otp={otpMode()} addresses={addresses} initialCoupon={sp.coupon ?? null} />
    </>
  );
}
