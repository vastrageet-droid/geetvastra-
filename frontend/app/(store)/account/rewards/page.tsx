import { Coins, Gift, Ticket } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { myGiftCards } from "@/app/actions/giftcards";
import { GiftBalance } from "@/components/store/gift-cards";
import { requireUser } from "@/lib/auth";
import { inr } from "@/lib/data";
import { myPoints } from "@/lib/loyalty";
import { getSettings } from "@/lib/store";

export const metadata: Metadata = { title: "Points & gift cards — GeetVastra", robots: { index: false } };

const REASON: Record<string, string> = { welcome: "Welcome bonus", earned: "Earned", redeemed: "Used", refund: "Returned", reversed: "Reversed", adjust: "Adjustment" };

export default async function Page() {
  const u = await requireUser("/account/rewards");
  const [{ balance, history }, cards, { loyalty }] = await Promise.all([myPoints(u.id), myGiftCards(), getSettings()]);
  return (
    <div className="space-y-6">
      <div className="card bg-mist" data-testid="points-card">
        <p className="flex items-center gap-2 text-sm font-semibold text-[#92400E]">
          <Coins size={16} aria-hidden /> GeetVastra Points
        </p>
        <p className="mt-2 text-5xl font-medium" data-testid="points-balance">{balance.toLocaleString("en-IN")}</p>
        <p className="text-sm text-soft">1 point = ₹1 off. Use them at checkout.</p>
        {loyalty.enabled && (
          <ul className="mt-4 grid gap-2 text-xs text-soft sm:grid-cols-3">
            <li className="py-1">Earn {loyalty.earnPer100} point{loyalty.earnPer100 === 1 ? "" : "s"} for every ₹100 you pay, credited when your order is delivered.</li>
            <li className="py-1">Points can pay up to {loyalty.redeemCapPercent}% of an order (minimum {loyalty.minRedeem}).</li>
            <li className="py-1">Cancelled or returned orders give back the points you used.</li>
          </ul>
        )}
      </div>

      <div className="card">
        <p className="mb-3 font-semibold">Points history</p>
        {history.length === 0 ? (
          <p className="text-sm text-soft">No points yet.</p>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {history.map((h) => (
              <li key={h.id} className="flex items-center justify-between py-2.5">
                <span>
                  <b className="font-semibold">{REASON[h.reason] ?? h.reason}</b>
                  {h.note && <span className="text-soft"> · {h.note}</span>}
                  <span className="block text-xs text-soft">{h.createdAt.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium" })}</span>
                </span>
                <span className={"font-semibold " + (h.points >= 0 ? "text-[#15803D]" : "text-[#B91C1C]")}>
                  {h.points >= 0 ? "+" : ""}
                  {h.points}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card">
        <div className="mb-3 flex items-center justify-between">
          <p className="flex items-center gap-2 font-semibold"><Gift size={16} aria-hidden /> Gift cards you sent</p>
          <Link href="/gift-cards" className="text-sm font-semibold text-wine">Send a gift card</Link>
        </div>
        {cards.length === 0 ? (
          <p className="text-sm text-soft">You haven&apos;t sent any gift cards yet.</p>
        ) : (
          <ul className="divide-y divide-line text-sm" data-testid="my-gift-cards">
            {cards.map((g) => (
              <li key={g.id} className="flex items-center justify-between gap-3 py-2.5">
                <span>
                  <b className="font-mono">{g.code}</b> to {g.recipientName}
                  <span className="block text-xs text-soft">
                    {g.createdAt.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium" })} · {g.status === "unpaid" ? "awaiting payment" : `balance ${inr(g.balance)}`}
                  </span>
                </span>
                <span className="font-semibold">{inr(g.initial)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card">
        <p className="mb-3 flex items-center gap-2 font-semibold"><Ticket size={16} aria-hidden /> Check a gift card balance</p>
        <GiftBalance />
      </div>
    </div>
  );
}
