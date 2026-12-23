import { ArrowLeft } from "lucide-react";
import { and, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { setBlocked } from "@/app/actions/admin";
import { adjustPoints } from "@/app/actions/admin-extra";
import { dt } from "@/components/admin/table";
import { ActionButton, ActionForm } from "@/components/admin/ui";
import { pointsBalance } from "@/lib/loyalty";
import { StatusBadge } from "@/components/store/order-view";
import { can, requireStaff } from "@/lib/auth";
import { inr } from "@/lib/data";
import { getDb, schema as s } from "@/lib/db";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireStaff("customers");
  const id = Number((await params).id) || 0;
  const db = await getDb();
  const u = await db.query.users.findFirst({ where: eq(s.users.id, id), with: { orders: { orderBy: desc(s.orders.createdAt) }, addresses: true } });
  if (!u) notFound();
  const [wish, revs, points] = await Promise.all([
    db.select({ name: s.products.name, slug: s.products.slug }).from(s.wishlist).innerJoin(s.products, eq(s.products.id, s.wishlist.productId)).where(eq(s.wishlist.userId, id)),
    db.select().from(s.reviews).where(and(eq(s.reviews.userId, id))),
    pointsBalance(db, id),
  ]);
  const live = u.orders.filter((o) => o.status !== "cancelled" && o.status !== "returned");
  const spent = live.reduce((a, o) => a + o.total, 0);
  const stats = [
    ["Orders", String(live.length)],
    ["Lifetime value", inr(spent)],
    ["Avg order", live.length ? inr(Math.round(spent / live.length)) : "—"],
    ["Reviews", String(revs.length)],
    ["Points", points.toLocaleString("en-IN")],
  ];
  return (
    <div className="space-y-6">
      <Link href="/admin/customers" className="text-sm text-[#6E5C57]">
        <ArrowLeft size={14} className="inline-block -mt-0.5" aria-hidden /> Customers
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">{u.name}</h1>
          <p className="text-sm text-[#6E5C57]">
            {u.email ?? "no email"} · {u.phone ? u.phone + (u.phoneVerified ? " (verified)" : "") : "no phone"} · joined {dt(u.createdAt)} · last login {dt(u.lastLoginAt)}
          </p>
        </div>
        {u.role === "customer" && (
          <ActionButton action={setBlocked.bind(null, u.id, !u.blocked)} confirm={u.blocked ? `Unblock ${u.name}?` : `Block ${u.name}? They will be signed out and can't log in.`} className={u.blocked ? "" : "text-[#B91C1C]"}>
            {u.blocked ? "Unblock customer" : "Block customer"}
          </ActionButton>
        )}
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        {stats.map(([l, v]) => (
          <div key={l} className="card !p-5">
            <p className="text-xs text-[#6E5C57]">{l}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{v}</p>
          </div>
        ))}
      </div>
      {u.role === "customer" && (
        <details className="card !py-4">
          <summary className="cursor-pointer text-sm font-semibold">Adjust points</summary>
          <ActionForm action={adjustPoints} submit="Update points" className="mt-3 max-w-md" resetOnOk>
            <input type="hidden" name="userId" value={u.id} />
            <div className="grid grid-cols-2 gap-3">
              <label>
                <span className="label">Points (+ / −)</span>
                <input name="points" type="number" required className="input" />
              </label>
              <label>
                <span className="label">Reason</span>
                <input name="note" className="input" placeholder="Goodwill for late delivery" />
              </label>
            </div>
          </ActionForm>
        </details>
      )}
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="card !p-0">
          <p className="p-5 font-bold">Orders</p>
          <table className="w-full text-sm">
            <tbody>
              {u.orders.map((o) => (
                <tr key={o.id} className="border-t border-black/5">
                  <td className="p-4">{can(me, "orders") ? <Link href={`/admin/orders/${o.number}`} className="font-semibold hover:text-[#5A1A2B]">{o.number}</Link> : o.number}</td>
                  <td className="p-4 text-[#6E5C57]">{dt(o.createdAt)}</td>
                  <td className="p-4">
                    <StatusBadge status={o.status} />
                  </td>
                  <td className="p-4 text-right font-semibold tabular-nums">{inr(o.total)}</td>
                </tr>
              ))}
              {!u.orders.length && (
                <tr>
                  <td className="p-5 text-[#6E5C57]">No orders yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="space-y-6">
          <div className="card text-sm">
            <p className="mb-2 font-bold">Addresses</p>
            {u.addresses.map((a) => (
              <p key={a.id} className="mb-2 text-[#58423F]">
                {a.name}, {a.line1}, {a.city} {a.pincode}
              </p>
            ))}
            {!u.addresses.length && <p className="text-[#6E5C57]">None saved.</p>}
          </div>
          <div className="card text-sm">
            <p className="mb-2 font-bold">Wishlist ({wish.length})</p>
            {wish.map((w) => (
              <Link key={w.slug} href={`/product/${w.slug}`} className="block py-0.5 text-[#58423F] hover:text-[#5A1A2B]">
                {w.name}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
