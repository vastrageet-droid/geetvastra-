import { desc, eq, inArray } from "drizzle-orm";
import Link from "next/link";
import { PageTitle, dt } from "@/components/admin/table";
import { ReturnActions } from "@/components/admin/return-actions";
import { requireStaff } from "@/lib/auth";
import { inr } from "@/lib/data";
import { getDb, schema as s } from "@/lib/db";
import { delhiveryOn, trackUrl } from "@/lib/delhivery";
import { displayName } from "@/lib/otp";
import { razorpayOn } from "@/lib/razorpay";
import { RETURN_STATUS_LABEL } from "@/lib/returns";
import { getSettings } from "@/lib/store";

const TABS = ["requested", "approved", "picked_up", "refunded", "rejected"] as const;
const METHOD: Record<string, string> = { razorpay: "Razorpay refund", manual: "UPI / bank transfer", credit: "Store credit" };

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireStaff("orders");
  const { status = "requested" } = await searchParams;
  const st = (TABS as readonly string[]).includes(status) ? (status as (typeof TABS)[number]) : "requested";
  const db = await getDb();
  const [rows, counts, { support }] = await Promise.all([
    db
      .select({ r: s.returns, o: s.orders, u: s.users })
      .from(s.returns)
      .innerJoin(s.orders, eq(s.orders.id, s.returns.orderId))
      .leftJoin(s.users, eq(s.users.id, s.returns.userId))
      .where(eq(s.returns.status, st))
      .orderBy(desc(s.returns.createdAt))
      .limit(100),
    db.select({ status: s.returns.status }).from(s.returns),
    getSettings(),
  ]);
  const items = rows.length ? await db.select().from(s.orderItems).where(inArray(s.orderItems.orderId, rows.map((x) => x.o.id))) : [];
  const n = (k: string) => counts.filter((c) => c.status === k).length;
  const rzp = razorpayOn();
  const dl = delhiveryOn();

  return (
    <div>
      <PageTitle count={rows.length}>Returns &amp; exchanges</PageTitle>
      <details className="card mb-5 !p-4 text-sm" open={!counts.length}>
        <summary className="cursor-pointer font-semibold">How returns work</summary>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[#58423F]">
          <li>
            The customer asks from <b>My orders → Return or exchange</b> within the return window (Settings). They pick a reason and add photos; you and they both get a message.
          </li>
          <li>
            <b>Requested:</b> check the reason and photos. <b>Approve</b> and choose how the parcel comes back: Delhivery reverse pickup (books a courier and an AWB), another courier&apos;s AWB, or the customer drops it off. Or <b>Decline</b> with a reason.
          </li>
          <li>
            <b>Approved:</b> when the parcel reaches you, check it and <b>mark it received</b>.
          </li>
          <li>
            <b>Picked up:</b> <b>Issue refund</b>: back to the original payment via Razorpay (online orders), a UPI / bank transfer you made (enter the UTR), or store credit as a gift card. The pieces go back into stock, the order becomes &quot;returned&quot;, and the customer is told. For an exchange, close it once the replacement is sent.
          </li>
        </ol>
        <p className="mt-2 text-xs text-[#7A6660]">
          Delhivery: {dl ? "connected" : "not connected (pickups need DELHIVERY_TOKEN)"} · Razorpay: {rzp ? "connected" : "not connected (online refunds need keys)"}
        </p>
      </details>
      <div className="mb-5 flex flex-wrap gap-2">
        {TABS.map((k) => (
          <Link key={k} href={`?status=${k}`} className={"rounded-full px-3.5 py-1.5 text-xs font-semibold " + (st === k ? "bg-[#2B1018] text-white" : "bg-white text-[#58423F]")}>
            {RETURN_STATUS_LABEL[k].split(" — ")[0]}
            {n(k) > 0 && <span className={"ml-1.5 rounded-full px-1.5 " + (st === k ? "bg-white/20" : "bg-[#F2EBE0]")}>{n(k)}</span>}
          </Link>
        ))}
      </div>
      <div className="space-y-3">
        {rows.map(({ r, o, u }) => {
          const lines = items.filter((i) => i.orderId === o.id);
          return (
            <div key={r.id} className="card grid gap-5 !p-5 md:grid-cols-[1fr_340px]" data-testid="return-row">
              <div className="min-w-0 text-sm">
                <p className="font-semibold">
                  <span className={"mr-2 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase " + (r.type === "exchange" ? "bg-[#E0E7FF] text-[#3730A3]" : "bg-[#FFEDD5] text-[#9A3412]")}>{r.type}</span>
                  <Link href={`/admin/orders/${o.number}`} className="hover:text-[#5A1A2B]">
                    Order {o.number}
                  </Link>{" "}
                  · {inr(o.total)} · {o.paymentMethod === "cod" ? "COD" : "Prepaid"} ({o.paymentStatus})
                </p>
                <p className="mt-1.5">
                  <b>{r.reason}</b>
                  {r.details && <span className="text-[#58423F]"> — {r.details}</span>}
                </p>
                <ul className="mt-2 space-y-0.5 text-xs text-[#58423F]">
                  {lines.map((i) => (
                    <li key={i.id}>
                      {i.name}
                      {i.variant ? ` · ${i.variant}` : ""} × {i.qty} · {inr(i.price * i.qty)}
                    </li>
                  ))}
                </ul>
                {r.photos.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {r.photos.map((p) => (
                      <a key={p} href={p} target="_blank" rel="noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p} alt="Customer photo" className="h-24 w-20 rounded-lg object-cover ring-1 ring-black/10 hover:ring-[#5A1A2B]" />
                      </a>
                    ))}
                  </div>
                )}
                <p className="mt-3 text-xs text-[#A2918B]">
                  {u ? displayName(u) : o.address.name} · {o.address.phone} · {o.address.city} {o.address.pincode} · requested {dt(r.createdAt)}
                </p>
                {r.pickupAwb && (
                  <p className="mt-1 text-xs">
                    Pickup AWB{" "}
                    <a href={trackUrl(r.pickupAwb)} target="_blank" rel="noreferrer" className="font-semibold text-[#5A1A2B] underline">
                      {r.pickupAwb}
                    </a>
                  </p>
                )}
                {r.refundAmount != null && (
                  <p className="mt-1 text-xs font-semibold text-[#166534]">
                    {inr(r.refundAmount)} · {METHOD[r.refundMethod ?? ""] ?? r.refundMethod}
                    {r.refundRef ? ` · ${r.refundRef}` : ""}
                  </p>
                )}
                {r.adminNote && <p className="mt-1 text-xs text-[#58423F]">Note: {r.adminNote}</p>}
              </div>
              {r.status in { requested: 1, approved: 1, picked_up: 1 } ? (
                <ReturnActions
                  id={r.id}
                  status={r.status}
                  type={r.type as "return" | "exchange"}
                  total={o.total}
                  online={rzp && o.paymentMethod === "online" && o.paymentStatus === "paid" && !!o.paymentRef}
                  delhivery={dl}
                  hasStoreAddress={!!support.storeAddress}
                />
              ) : (
                <p className="self-center text-xs text-[#6E5C57]">
                  Closed {dt(r.updatedAt)}.{r.status === "refunded" && r.type === "return" ? " Stock restored and order marked returned." : ""}
                </p>
              )}
            </div>
          );
        })}
        {!rows.length && <p className="card text-center text-[#6E5C57]">Nothing here.</p>}
      </div>
    </div>
  );
}
