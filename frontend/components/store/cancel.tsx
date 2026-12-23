"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { cancelOrder } from "@/app/actions/store";
import { useCart } from "@/components/cart";

export function CancelOrderButton({ number }: { number: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const { toast } = useCart();
  return (
    <button
      disabled={pending}
      onClick={() => {
        if (!confirm("Cancel this order? Paid orders are refunded to the original payment method.")) return;
        start(async () => {
          const r = await cancelOrder(number);
          toast(r.error ?? "Order cancelled");
          router.refresh();
        });
      }}
      className="rounded-full border border-[#B91C1C]/30 px-4 py-2 text-sm font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] disabled:opacity-50"
    >
      {pending ? "Cancelling…" : "Cancel order"}
    </button>
  );
}
