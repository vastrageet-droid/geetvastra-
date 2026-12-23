import Link from "next/link";
import { Pager, PageTitle, dtt } from "@/components/admin/table";
import { TableFilters } from "@/components/admin/ui";
import { StatusBadge } from "@/components/store/order-view";
import { inr } from "@/lib/data";
import { ORDER_STATUSES } from "@/lib/permissions";
import * as L from "@/lib/loaders";

const PER = 25;

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const { rows, n, sc } = await L.orders(sp, PER);
  return (
    <div>
      <PageTitle
        count={n}
        actions={
          <a href="/admin/orders/export" className="rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-black/10 hover:bg-white">
            Export CSV
          </a>
        }
      >
        Orders
      </PageTitle>
      <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto">
        {[["", "All"], ...ORDER_STATUSES.map((x) => [x, x])].map(([k, l]) => (
          <Link
            key={k}
            href={k ? `?status=${k}` : "?"}
            className={"shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize " + ((sp.status ?? "") === k ? "bg-[#2B1018] text-white" : "bg-white text-[#58423F]")}
          >
            {l} {k && <span className="opacity-60">{sc[k] ?? 0}</span>}
          </Link>
        ))}
      </div>
      <TableFilters q={sp.q} selects={[{ name: "pay", value: sp.pay ?? "", options: [["", "Any payment"], ["online", "Online"], ["cod", "Cash on delivery"]] }]} />
      <div className="card mt-5 overflow-x-auto !p-0">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="border-b border-black/5 text-left text-xs text-[#6E5C57]">
            <tr>
              <th className="p-4 font-medium">Order</th>
              <th className="p-4 font-medium">Date</th>
              <th className="p-4 font-medium">Customer</th>
              <th className="p-4 font-medium">Items</th>
              <th className="p-4 font-medium">Payment</th>
              <th className="p-4 font-medium">Status</th>
              <th className="p-4 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.id} className="border-b border-black/5 last:border-0 hover:bg-[#FBF8F2]">
                <td className="p-4">
                  <Link href={`/admin/orders/${o.number}`} className="font-semibold hover:text-[#5A1A2B]">
                    {o.number}
                  </Link>
                </td>
                <td className="p-4 text-[#6E5C57]">{dtt(o.createdAt)}</td>
                <td className="p-4">
                  <span className="block">{o.address.name}</span>
                  <span className="block text-xs text-[#A2918B]">{o.email || o.address.phone}</span>
                </td>
                <td className="p-4">{o.items.reduce((a, i) => a + i.qty, 0)}</td>
                <td className="p-4">
                  <span className="mr-2 text-xs uppercase text-[#6E5C57]">{o.paymentMethod}</span>
                  <StatusBadge status={o.paymentStatus} payment />
                </td>
                <td className="p-4">
                  <StatusBadge status={o.status} />
                </td>
                <td className="p-4 text-right font-semibold tabular-nums">{inr(o.total)}</td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={7} className="p-10 text-center text-[#6E5C57]">
                  No orders match.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pager page={page} total={n} per={PER} sp={sp} />
    </div>
  );
}
