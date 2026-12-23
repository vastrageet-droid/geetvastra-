import { ArrowLeft } from "lucide-react";
import { and, desc, eq, inArray } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CancelOrderButton } from "@/components/store/cancel";
import { BuyAgain, ReturnRequest } from "@/components/store/extras";
import { OrderView } from "@/components/store/order-view";
import { requireUser } from "@/lib/auth";
import { getDb, schema as s } from "@/lib/db";
import { refundLine, RETURN_STATUS_LABEL } from "@/lib/returns";
import { getSettings } from "@/lib/store";

export default async function Page({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const u = await requireUser(`/account/orders/${number}`);
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: and(eq(s.orders.number, number), eq(s.orders.userId, u.id)), with: { items: true, events: true } });
  if (!o) notFound();
  const [{ returns: rs }, [ret]] = await Promise.all([getSettings(), db.select().from(s.returns).where(eq(s.returns.orderId, o.id)).orderBy(desc(s.returns.createdAt)).limit(1)]);

  // Return window counts from the delivery date.
  const deliveredAt = [...o.events].reverse().find((e) => e.status === "delivered")?.createdAt;
  const daysLeft = deliveredAt ? rs.days - Math.floor((Date.now() - deliveredAt.getTime()) / 86400000) : 0;
  const canReturn = rs.enabled && o.status === "delivered" && daysLeft > 0 && (!ret || ret.status === "rejected");

  // Buy again: only products that are still on sale.
  const ids = o.items.map((i) => i.productId).filter((x): x is number => !!x);
  const live = ids.length ? await db.select().from(s.products).where(and(inArray(s.products.id, ids), eq(s.products.status, "active"))) : [];
  const again = o.items.flatMap((i) => {
    const p = live.find((x) => x.id === i.productId);
    return p && (p.madeToOrder || p.stock > 0) ? [{ slug: p.slug, name: p.name, price: p.price, color: p.colors.body, variant: i.variant }] : [];
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/account/orders" className="text-sm font-semibold text-[#6E5C57] hover:text-[#2B1018]">
          <ArrowLeft size={14} className="inline-block -mt-0.5" aria-hidden /> All orders
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <a href={`/invoice/${o.number}`} target="_blank" className="rounded-full bg-white px-4 py-2 text-sm font-semibold ring-1 ring-black/10 hover:ring-black/30">
            ⤓ Invoice
          </a>
          <BuyAgain items={again} />
          {["pending", "confirmed"].includes(o.status) && <CancelOrderButton number={o.number} />}
        </div>
      </div>
      {ret && (
        <p className="rounded-2xl bg-[#FFF7ED] px-5 py-3 text-sm">
          <b>{ret.type === "exchange" ? "Exchange" : "Return"}:</b> {RETURN_STATUS_LABEL[ret.status]} · {ret.reason}
          {ret.refundAmount != null && <span className="block text-xs font-semibold text-[#166534]">{refundLine(ret)}</span>}
          {ret.adminNote && <span className="block text-xs text-[#6E5C57]">Note from us: {ret.adminNote}</span>}
        </p>
      )}
      {canReturn && (
        <div>
          <ReturnRequest number={o.number} days={rs.days} />
          <p className="mt-1 text-xs text-[#A2918B]">
            {daysLeft} day{daysLeft === 1 ? "" : "s"} left to request a return
          </p>
        </div>
      )}
      <OrderView o={o} owner />
    </div>
  );
}
