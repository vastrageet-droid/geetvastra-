import { ArrowRight, Check } from "lucide-react";
import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderView } from "@/components/store/order-view";
import { can, getUser, ordersFromCookie } from "@/lib/auth";
import { getDb, schema as s } from "@/lib/db";

export const metadata: Metadata = { title: "Order confirmed — GeetVastra", robots: { index: false } };

export default async function Page({ params, searchParams }: { params: Promise<{ number: string }>; searchParams: Promise<{ pay?: string }> }) {
  const [{ number }, { pay }] = await Promise.all([params, searchParams]);
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: eq(s.orders.number, number), with: { items: true, events: true } });
  if (!o) notFound();
  const u = await getUser();
  const mine = ordersFromCookie((await cookies()).get("gv_orders")?.value);
  if (!(u && (u.id === o.userId || can(u, "orders"))) && !mine.includes(number)) notFound();
  return (
    <div className="mx-auto max-w-5xl">
      <div className="mt-6 text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#DCFCE7] text-3xl text-[#15803D]">
          <Check size={32} strokeWidth={3} aria-hidden /></div>
        <h1 className="mt-4 text-4xl font-extrabold tracking-tight">
          Thank you, <span className="grad">{o.address.name.split(" ")[0]}</span>
        </h1>
        {pay && o.paymentStatus !== "paid" && (
          <p className="mx-auto mt-3 max-w-md rounded-xl bg-[#FBF4E6] px-4 py-2 text-sm text-[#92400E]" data-testid="pay-pending">
            {pay === "failed" ? "We could not verify your payment." : "Your order is saved but the payment was not completed."} You can pay from the order below.
          </p>
        )}
        <p className="mt-2 text-[#6E5C57]">Your order is with our atelier. Track it anytime from My orders{o.email ? <> — updates go to {o.email}</> : null}.</p>
        <div className="mt-5 flex justify-center gap-3">
          <Link href="/shop" className="rounded-full border border-black/15 px-5 py-2.5 text-sm font-semibold hover:bg-white">
            Continue shopping
          </Link>
          {u && (
            <Link href={`/account/orders/${o.number}`} className="btn-pink">
              Track order <span className="knob"><ArrowRight size={15} strokeWidth={2.5} /></span>
            </Link>
          )}
        </div>
      </div>
      <div className="mt-10">
        <OrderView o={o} owner={!!u && u.id === o.userId} />
      </div>
    </div>
  );
}
