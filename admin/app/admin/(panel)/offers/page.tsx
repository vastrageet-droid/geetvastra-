import { saveOffers } from "@/app/actions/admin-extra";
import { PageTitle } from "@/components/admin/table";
import { ActionForm } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";
import { getSettings } from "@/lib/store";

export default async function Page() {
  await requireStaff("coupons");
  const { tiers, loyalty } = await getSettings();
  const rows = [...tiers.tiers, ...Array(Math.max(0, 6 - tiers.tiers.length)).fill(null)].slice(0, 6) as ({ min: number; off: number } | null)[];
  return (
    <div className="max-w-3xl">
      <PageTitle>Offers &amp; loyalty</PageTitle>
      <ActionForm action={saveOffers} submit="Save offers">
        <div className="space-y-6">
          <div className="card">
            <div className="flex items-center justify-between">
              <p className="text-lg font-bold">Spend more, save more</p>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="tiersEnabled" defaultChecked={tiers.enabled} className="accent-[#5A1A2B]" /> On
              </label>
            </div>
            <p className="mt-1 text-sm text-[#6E5C57]">Applied automatically in the cart. It doesn&apos;t stack with coupons: the customer gets whichever saves more.</p>
            <div className="mt-4 space-y-2">
              <div className="grid grid-cols-2 gap-3 text-xs font-semibold uppercase tracking-wider text-[#A2918B]">
                <span>Order value from (₹)</span>
                <span>Discount (₹)</span>
              </div>
              {rows.map((t, i) => (
                <div key={i} className="grid grid-cols-2 gap-3">
                  <input name={`tierMin${i}`} type="number" min={1} defaultValue={t?.min ?? ""} className="input !py-2" aria-label={`Tier ${i + 1} order value`} />
                  <input name={`tierOff${i}`} type="number" min={1} defaultValue={t?.off ?? ""} className="input !py-2" aria-label={`Tier ${i + 1} discount`} />
                </div>
              ))}
            </div>
          </div>
          <div className="card">
            <div className="flex items-center justify-between">
              <p className="text-lg font-bold">GeetVastra Points</p>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="loyaltyEnabled" defaultChecked={loyalty.enabled} className="accent-[#5A1A2B]" /> On
              </label>
            </div>
            <p className="mt-1 text-sm text-[#6E5C57]">1 point = ₹1. Points are credited when an order is delivered and returned if an order is cancelled.</p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <label>
                <span className="label">Points per ₹100 paid</span>
                <input name="earnPer100" type="number" min={0} max={20} defaultValue={loyalty.earnPer100} className="input" />
              </label>
              <label>
                <span className="label">Welcome bonus (new accounts)</span>
                <input name="welcome" type="number" min={0} defaultValue={loyalty.welcome} className="input" />
              </label>
              <label>
                <span className="label">Max share of an order (%)</span>
                <input name="redeemCapPercent" type="number" min={1} max={100} defaultValue={loyalty.redeemCapPercent} className="input" />
              </label>
              <label>
                <span className="label">Minimum points to redeem</span>
                <input name="minRedeem" type="number" min={0} defaultValue={loyalty.minRedeem} className="input" />
              </label>
            </div>
          </div>
        </div>
      </ActionForm>
    </div>
  );
}
