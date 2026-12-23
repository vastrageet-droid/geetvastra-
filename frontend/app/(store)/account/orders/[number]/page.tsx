import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { CancelOrderButton } from "@/components/store/cancel";
import { BuyAgain, ReturnRequest } from "@/components/store/extras";
import { OrderView } from "@/components/store/order-view";
import { myOrder } from "@/lib/loaders";
import { refundLine, RETURN_STATUS_LABEL } from "@/lib/returns";

export default async function Page({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const { o, shipment, canPay, ret, returnDays, daysLeft, canReturn, again } = await myOrder(number);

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
          <ReturnRequest number={o.number} days={returnDays} />
          <p className="mt-1 text-xs text-[#A2918B]">
            {daysLeft} day{daysLeft === 1 ? "" : "s"} left to request a return
          </p>
        </div>
      )}
      <OrderView o={o} shipment={shipment} owner canPay={canPay} />
    </div>
  );
}
