"use client";

import { ArrowRight, Check, Gift } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { buyGiftCard, checkGiftCard, confirmGiftCardPayment } from "@/app/actions/giftcards";
import { payWithRazorpay } from "@/lib/client/razorpay";
import { GIFT_AMOUNTS } from "@/lib/offers";

const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

export function GiftBalance() {
  const [code, setCode] = useState("");
  const [r, setR] = useState<Awaited<ReturnType<typeof checkGiftCard>> | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => setR(await checkGiftCard(code)));
      }}
      className="space-y-2"
    >
      <div className="flex gap-2">
        <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="GV-XXXX-XXXX" className="input !py-2 font-mono" aria-label="Gift card code" data-testid="balance-code" />
        <button disabled={pending} className="rounded-full bg-black/5 px-4 text-sm font-semibold hover:bg-black/10">
          Check
        </button>
      </div>
      {r?.error && <p className="text-xs text-[#B91C1C]">{r.error}</p>}
      {r?.balance != null && (
        <p className="text-sm" data-testid="balance-result">
          Balance <b>{inr(r.balance)}</b>
          {r.expires && <span className="text-[#6E5C57]"> · valid till {r.expires.split("-").reverse().join("/")}</span>}
        </p>
      )}
    </form>
  );
}

export function BuyGiftCard({ loggedIn, gateway }: { loggedIn: boolean; gateway: boolean }) {
  const router = useRouter();
  const [amount, setAmount] = useState(5000);
  const [custom, setCustom] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const value = custom ? Number(custom) : amount;

  if (done)
    return (
      <div className="card text-center" data-testid="gift-done">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[#DCFCE7] text-[#15803D]">
          <Check size={28} strokeWidth={3} aria-hidden />
        </div>
        <p className="mt-3 text-xl font-bold">Gift card sent</p>
        <p className="mt-1 text-sm text-[#6E5C57]">
          Code <b className="font-mono text-[#2B1018]">{done}</b> is on its way to the recipient. You&apos;ll also find it under Points &amp; gift cards in your account.
        </p>
      </div>
    );

  return (
    <form
      className="card space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!loggedIn) return router.push("/login?next=/gift-cards");
        const fd = new FormData(e.currentTarget);
        setErr(null);
        start(async () => {
          const r = await buyGiftCard({
            amount: value,
            recipientName: String(fd.get("recipientName") ?? ""),
            recipientContact: String(fd.get("recipientContact") ?? ""),
            message: String(fd.get("message") ?? ""),
          });
          if (r.error || !r.code) return setErr(r.error ?? "Please try again");
          if (!r.pay) return setDone(r.code);
          try {
            const res = await payWithRazorpay({ ...r.pay, description: "GeetVastra gift card" });
            if (!res) return setErr("Payment was not completed. Your gift card will be sent once it is paid.");
            const c = await confirmGiftCardPayment({ code: r.code, ...res });
            if (c.error) return setErr(c.error);
            setDone(r.code);
          } catch (e) {
            setErr(e instanceof Error ? e.message : "Payment could not start");
          }
        });
      }}
    >
      <div>
        <span className="label">Amount</span>
        <div className="mt-1 grid grid-cols-4 gap-2" data-testid="gift-amounts">
          {GIFT_AMOUNTS.map((a) => (
            <button key={a} type="button" onClick={() => (setAmount(a), setCustom(""))} className={"rounded-xl py-2.5 text-sm font-bold ring-2 " + (!custom && amount === a ? "bg-[#F5ECE8] ring-[#5A1A2B]" : "bg-[#FAF6EF] ring-transparent")}>
              {inr(a)}
            </button>
          ))}
        </div>
        <input value={custom} onChange={(e) => setCustom(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" placeholder="Or enter an amount (₹1,000 – ₹1,00,000)" className="input mt-2" aria-label="Custom amount" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label>
          <span className="label">Recipient&apos;s name</span>
          <input name="recipientName" required className="input" />
        </label>
        <label>
          <span className="label">Their mobile or email</span>
          <input name="recipientContact" required placeholder="10-digit mobile or email" className="input" />
        </label>
        <label className="sm:col-span-2">
          <span className="label">Message (optional)</span>
          <textarea name="message" rows={2} maxLength={200} className="input" placeholder="Happy birthday! Pick something beautiful." />
        </label>
      </div>
      {err && (
        <p className="rounded-xl bg-[#FEF2F2] px-3 py-2 text-sm text-[#B91C1C]" role="alert">
          {err}
        </p>
      )}
      <button disabled={pending || !value} className="btn-pink w-full justify-center disabled:opacity-40" data-testid="gift-buy">
        <Gift size={16} aria-hidden /> {pending ? "Please wait…" : loggedIn ? `Pay ${inr(value || 0)}` : "Log in to continue"} <span className="knob"><ArrowRight size={15} strokeWidth={2.5} /></span>
      </button>
      <p className="text-center text-xs text-[#A2918B]">{gateway ? "Secure payment by Razorpay." : "Test mode: no real charge."} Valid for 12 months on everything at GeetVastra. Use across several orders.</p>
    </form>
  );
}
