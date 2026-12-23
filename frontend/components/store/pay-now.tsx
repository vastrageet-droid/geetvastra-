"use client";

import { CreditCard } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { confirmPayment, startPayment } from "@/app/actions/store";
import { payWithRazorpay } from "@/lib/client/razorpay";

/** "Pay now" for an online order whose payment was not completed. */
export function PayNow({ number, amount }: { number: string; amount: number }) {
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="mt-3" data-testid="pay-now">
      <button
        disabled={pending}
        onClick={() =>
          start(async () => {
            setErr(null);
            const p = await startPayment(number);
            if ("error" in p) return setErr(p.error);
            try {
              const r = await payWithRazorpay({ ...p, description: `Order ${number}` });
              if (!r) return;
              const c = await confirmPayment({ number, ...r });
              if (c.error) return setErr(c.error);
              router.replace(`/account/orders/${number}`);
              router.refresh();
            } catch (e) {
              setErr(e instanceof Error ? e.message : "Payment could not start");
            }
          })
        }
        className="btn-pink w-full justify-center disabled:opacity-50"
      >
        <CreditCard size={16} aria-hidden /> {pending ? "Opening payment…" : `Pay ₹${amount.toLocaleString("en-IN")} now`}
      </button>
      {err && <p className="mt-2 text-xs text-[#B91C1C]">{err}</p>}
    </div>
  );
}
