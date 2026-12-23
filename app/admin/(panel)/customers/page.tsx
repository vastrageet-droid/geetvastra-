import { and, count, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import Link from "next/link";
import { Pager, PageTitle, dt } from "@/components/admin/table";
import { TableFilters } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";
import { inr } from "@/lib/data";
import { getDb, schema as s } from "@/lib/db";

const PER = 25;

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("customers");
  const sp = await searchParams;
  const db = await getDb();
  const page = Math.max(1, Number(sp.page) || 1);
  const where: SQL[] = [eq(s.users.role, "customer")];
  if (sp.q) where.push(or(ilike(s.users.name, `%${sp.q}%`), ilike(s.users.email, `%${sp.q}%`), ilike(s.users.phone, `%${sp.q}%`))!);
  if (sp.blocked === "1") where.push(eq(s.users.blocked, true));
  const w = and(...where);
  const live = sql`${s.orders.status} not in ('cancelled','returned')`;
  const spent = sql<number>`coalesce(sum(${s.orders.total}) filter (where ${live}), 0)`.mapWith(Number);
  const orders = sql<number>`count(${s.orders.id}) filter (where ${live})`.mapWith(Number);
  const order =
    sp.sort === "spent" ? desc(spent) : sp.sort === "orders" ? desc(orders) : desc(s.users.createdAt);
  const [rows, [{ n }]] = await Promise.all([
    db
      .select({ u: s.users, spent, orders, last: sql<Date | null>`max(${s.orders.createdAt})`.mapWith((v) => (v ? new Date(v) : null)) })
      .from(s.users)
      .leftJoin(s.orders, eq(s.orders.userId, s.users.id))
      .where(w)
      .groupBy(s.users.id)
      .orderBy(order)
      .limit(PER)
      .offset((page - 1) * PER),
    db.select({ n: count() }).from(s.users).where(w),
  ]);
  return (
    <div>
      <PageTitle count={n}>Customers</PageTitle>
      <TableFilters
        q={sp.q}
        selects={[
          { name: "sort", value: sp.sort ?? "", options: [["", "Newest"], ["spent", "Top spenders"], ["orders", "Most orders"]] },
          { name: "blocked", value: sp.blocked ?? "", options: [["", "All"], ["1", "Blocked only"]] },
        ]}
      />
      <div className="card mt-5 overflow-x-auto !p-0">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="border-b border-black/5 text-left text-xs text-[#6E5C57]">
            <tr>
              <th className="p-4 font-medium">Customer</th>
              <th className="p-4 font-medium">Joined</th>
              <th className="p-4 text-right font-medium">Orders</th>
              <th className="p-4 text-right font-medium">Spent</th>
              <th className="p-4 font-medium">Last order</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ u, spent, orders, last }) => (
              <tr key={u.id} className="border-b border-black/5 last:border-0 hover:bg-[#FBF8F2]">
                <td className="p-4">
                  <Link href={`/admin/customers/${u.id}`} className="font-semibold hover:text-[#5A1A2B]">
                    {u.name || "(no name yet)"}
                  </Link>
                  {u.blocked && <span className="ml-2 rounded-full bg-[#FEE2E2] px-2 py-0.5 text-[10px] font-bold text-[#991B1B]">Blocked</span>}
                  <span className="block text-xs text-[#A2918B]">{[u.phone, u.email].filter(Boolean).join(" · ")}</span>
                </td>
                <td className="p-4 text-[#6E5C57]">{dt(u.createdAt)}</td>
                <td className="p-4 text-right tabular-nums">{orders}</td>
                <td className="p-4 text-right font-semibold tabular-nums">{inr(spent)}</td>
                <td className="p-4 text-[#6E5C57]">{dt(last)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager page={page} total={n} per={PER} sp={sp} />
    </div>
  );
}
