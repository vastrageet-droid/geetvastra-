import { desc, eq } from "drizzle-orm";
import { issueGiftCard, setGiftCardStatus } from "@/app/actions/admin-extra";
import { PageTitle, dt } from "@/components/admin/table";
import { ActionButton, ActionForm } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";
import { inr } from "@/lib/data";
import { getDb, schema as s } from "@/lib/db";

export default async function Page() {
  await requireStaff("coupons");
  const db = await getDb();
  const rows = await db
    .select({ g: s.giftCards, buyer: s.users.name })
    .from(s.giftCards)
    .leftJoin(s.users, eq(s.users.id, s.giftCards.purchaserId))
    .orderBy(desc(s.giftCards.createdAt))
    .limit(200);
  const live = rows.filter((r) => r.g.status === "active");
  const outstanding = live.reduce((a, r) => a + r.g.balance, 0);
  return (
    <div>
      <PageTitle count={rows.length}>Gift cards</PageTitle>
      <p className="-mt-3 mb-6 text-sm text-[#6E5C57]">
        {live.length} active · {inr(outstanding)} unspent balance
      </p>
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="card overflow-x-auto !p-0">
          <table className="w-full text-sm">
            <thead className="bg-black/[0.03] text-left text-xs uppercase tracking-wider text-[#6E5C57]">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">For</th>
                <th className="px-4 py-3">Bought by</th>
                <th className="px-4 py-3 text-right">Value</th>
                <th className="px-4 py-3 text-right">Balance</th>
                <th className="px-4 py-3">Expires</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {rows.map(({ g, buyer }) => (
                <tr key={g.id}>
                  <td className="px-4 py-3 font-mono font-semibold">{g.code}</td>
                  <td className="px-4 py-3">
                    {g.recipientName || "—"}
                    <span className="block text-xs text-[#A2918B]">{g.recipientContact}</span>
                  </td>
                  <td className="px-4 py-3 text-[#6E5C57]">{buyer ?? "Issued by staff"}</td>
                  <td className="px-4 py-3 text-right">{inr(g.initial)}</td>
                  <td className="px-4 py-3 text-right font-semibold">{inr(g.balance)}</td>
                  <td className="px-4 py-3 text-xs text-[#6E5C57]">{dt(g.expiresAt)}</td>
                  <td className="px-4 py-3 text-right">
                    {g.status === "unpaid" ? (
                      <span className="text-xs text-[#A2918B]">Awaiting payment</span>
                    ) : (
                      <ActionButton action={setGiftCardStatus.bind(null, g.id, g.status === "active" ? "disabled" : "active")} className={g.status === "active" ? "text-[#B91C1C]" : ""}>
                        {g.status === "active" ? "Disable" : "Enable"}
                      </ActionButton>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card h-fit">
          <p className="mb-1 text-lg font-bold">Issue a gift card</p>
          <p className="mb-4 text-xs text-[#6E5C57]">For goodwill, contests or store credit. No payment is taken.</p>
          <ActionForm action={issueGiftCard} submit="Issue card" resetOnOk>
            <div className="grid grid-cols-2 gap-3">
              <label>
                <span className="label">Amount (₹)</span>
                <input name="amount" type="number" min={100} required className="input" />
              </label>
              <label>
                <span className="label">Valid for (months)</span>
                <input name="months" type="number" min={1} max={36} defaultValue={12} className="input" />
              </label>
              <label className="col-span-2">
                <span className="label">Recipient name</span>
                <input name="recipientName" className="input" />
              </label>
              <label className="col-span-2">
                <span className="label">Recipient mobile or email</span>
                <input name="recipientContact" className="input" />
              </label>
              <label className="col-span-2">
                <span className="label">Message</span>
                <input name="message" maxLength={200} className="input" />
              </label>
              <label className="col-span-2 flex items-center gap-2 text-sm">
                <input type="checkbox" name="send" defaultChecked className="accent-[#5A1A2B]" /> Send the code to the recipient
              </label>
            </div>
          </ActionForm>
        </div>
      </div>
    </div>
  );
}
