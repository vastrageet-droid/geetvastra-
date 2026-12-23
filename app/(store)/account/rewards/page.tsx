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
      <div className="card bg-gradient-to-br from-[#FBF4E6] to-white" data-testid="points-card">
        <p className="flex items-center gap-2 text-sm font-semibold text-[#92400E]">
          <Coins size={16} aria-hidden /> GeetVastra Points
        </p>
        <p className="mt-2 text-5xl font-extrabold" data-testid="points-balance">{balance.toLocaleString("en-IN")}</p>
        <p className="text-sm text-[#6E5C57]">1 point = ₹1 off. Use them at checkout.</p>
        {loyalty.enabled && (
          <ul className="mt-4 grid gap-2 text-xs text-[#58423F] sm:grid-cols-3">
            <li className="rounded-xl bg-white/70 px-3 py-2">Earn {loyalty.earnPer100} point{loyalty.earnPer100 === 1 ? "" : "s"} for every ₹100 you pay, credited when your order is delivered.</li>
            <li className="rounded-xl bg-white/70 px-3 py-2">Points can pay up to {loyalty.redeemCapPercent}% of an order (minimum {loyalty.minRedeem}).</li>
            <li className="rounded-xl bg-white/70 px-3 py-2">Cancelled or returned orders give back the points you used.</li>
          </ul>
        )}
      </div>

      <div className="card">
        <p className="mb-3 font-bold">Points history</p>
        {history.length === 0 ? (
          <p className="text-sm text-[#6E5C57]">No points yet.</p>
        ) : (
          <ul className="divide-y divide-black/5 text-sm">
            {history.map((h) => (
              <li key={h.id} className="flex items-center justify-between py-2.5">
                <span>
                  <b className="font-semibold">{REASON[h.reason] ?? h.reason}</b>
                  {h.note && <span className="text-[#6E5C57]"> · {h.note}</span>}
                  <span className="block text-xs text-[#A2918B]">{h.createdAt.toLocaleDateString("en-IN", { dateStyle: "medium" })}</span>
                </span>
                <span className={"font-bold " + (h.points >= 0 ? "text-[#15803D]" : "text-[#B91C1C]")}>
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
          <p className="flex items-center gap-2 font-bold"><Gift size={16} aria-hidden /> Gift cards you sent</p>
          <Link href="/gift-cards" className="text-sm font-semibold text-[#5A1A2B]">Send a gift card</Link>
        </div>
        {cards.length === 0 ? (
          <p className="text-sm text-[#6E5C57]">You haven&apos;t sent any gift cards yet.</p>
        ) : (
          <ul className="divide-y divide-black/5 text-sm" data-testid="my-gift-cards">
            {cards.map((g) => (
              <li key={g.id} className="flex items-center justify-between gap-3 py-2.5">
                <span>
                  <b className="font-mono">{g.code}</b> to {g.recipientName}
                  <span className="block text-xs text-[#A2918B]">
                    {g.createdAt.toLocaleDateString("en-IN", { dateStyle: "medium" })} · {g.status === "unpaid" ? "awaiting payment" : `balance ${inr(g.balance)}`}
                  </span>
                </span>
                <span className="font-semibold">{inr(g.initial)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card">
        <p className="mb-3 flex items-center gap-2 font-bold"><Ticket size={16} aria-hidden /> Check a gift card balance</p>
        <GiftBalance />
      </div>
    </div>
  );
}
