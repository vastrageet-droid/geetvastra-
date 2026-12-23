import { desc, eq, isNull } from "drizzle-orm";
import Link from "next/link";
import { markAlertsNotified, notifyRestocked } from "@/app/actions/admin";
import { PageTitle, dt } from "@/components/admin/table";
import { ActionButton } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";
import { getDb, schema as s } from "@/lib/db";
import { prettyPhone } from "@/lib/otp";

/** Shoppers who asked to be told when a sold-out silk is back. */
export default async function Page() {
  await requireStaff("products");
  const rows = await (await getDb())
    .select({ a: s.stockAlerts, p: { id: s.products.id, name: s.products.name, slug: s.products.slug, stock: s.products.stock, madeToOrder: s.products.madeToOrder } })
    .from(s.stockAlerts)
    .innerJoin(s.products, eq(s.products.id, s.stockAlerts.productId))
    .where(isNull(s.stockAlerts.notifiedAt))
    .orderBy(desc(s.stockAlerts.createdAt));
  const groups = [...Map.groupBy(rows, (r) => r.p.id).values()].sort((a, b) => Number(b[0].p.stock > 0) - Number(a[0].p.stock > 0) || b.length - a.length);
  return (
    <div>
      <PageTitle count={rows.length}>Back-in-stock requests</PageTitle>
      <p className="-mt-3 mb-5 text-sm text-[#6E5C57]">When stock is added (inventory, product edit, a return or a cancellation) these shoppers get a message automatically. You can also send it here, or mark them notified if you contacted them yourself.</p>
      <div className="space-y-3">
        {groups.map((g) => {
          const p = g[0].p;
          return (
            <div key={p.id} className="card !p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-semibold">
                  <Link href={`/admin/products/${p.id}`} className="hover:text-[#5A1A2B]">
                    {p.name}
                  </Link>{" "}
                  <span className={"ml-2 rounded-full px-2 py-0.5 text-[11px] font-bold " + (p.stock > 0 ? "bg-[#DCFCE7] text-[#166534]" : "bg-[#FEE2E2] text-[#991B1B]")}>{p.stock > 0 ? `Back in stock (${p.stock})` : "Still sold out"}</span>
                </p>
                <div className="flex gap-2">
                  {(p.stock > 0 || p.madeToOrder) && (
                    <ActionButton action={notifyRestocked.bind(null, p.id)} confirm={`Send a back-in-stock message to ${g.length} shopper${g.length === 1 ? "" : "s"}?`} className="bg-[#5A1A2B] text-white hover:!bg-[#3A0F1B]">
                      Send to {g.length}
                    </ActionButton>
                  )}
                  <ActionButton action={markAlertsNotified.bind(null, p.id)} confirm={`Mark all ${g.length} shoppers as notified without sending?`}>
                    Mark notified
                  </ActionButton>
                </div>
              </div>
              <ul className="mt-3 flex flex-wrap gap-2 text-xs">
                {g.map(({ a }) => (
                  <li key={a.id} className="rounded-full bg-[#FAF6EF] px-3 py-1" title={`Asked ${dt(a.createdAt)}`}>
                    {a.contact.startsWith("+") ? prettyPhone(a.contact) : a.contact}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
        {!groups.length && <p className="card text-center text-[#6E5C57]">No open requests.</p>}
      </div>
    </div>
  );
}
