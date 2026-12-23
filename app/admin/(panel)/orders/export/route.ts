import { desc } from "drizzle-orm";
import { csv } from "@/components/admin/table";
import { can, getUser } from "@/lib/auth";
import { getDb, schema as s } from "@/lib/db";

export async function GET() {
  if (!can(await getUser(), "orders")) return new Response("Forbidden", { status: 403 });
  const rows = await (await getDb()).query.orders.findMany({ orderBy: desc(s.orders.createdAt), with: { items: true } });
  return csv(
    `geetvastra-orders-${new Date().toISOString().slice(0, 10)}.csv`,
    ["number", "date", "email", "name", "city", "pincode", "items", "subtotal", "discount", "shipping", "tax", "total", "coupon", "payment", "payment_status", "status", "tracking"],
    rows.map((o) => [
      o.number,
      o.createdAt.toISOString(),
      o.email,
      o.address.name,
      o.address.city,
      o.address.pincode,
      o.items.map((i) => `${i.qty}x ${i.name}${i.variant ? ` (${i.variant})` : ""}`).join("; "),
      o.subtotal,
      o.discount,
      o.shipping,
      o.tax,
      o.total,
      o.couponCode,
      o.paymentMethod,
      o.paymentStatus,
      o.status,
      o.tracking,
    ]),
  );
}
