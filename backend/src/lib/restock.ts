import { and, eq, inArray, sql } from "drizzle-orm";
import { getDb, schema as s } from "@gv/db";
import { contactTarget, notify, notifyStaff, SITE } from "./notify";

/** Sends the open "notify me" requests for products now available, then marks them notified. Returns how many were sent. */
export async function sendRestockAlerts(productIds: number[]) {
  if (!productIds.length) return 0;
  const db = await getDb();
  const ps = await db.select().from(s.products).where(inArray(s.products.id, [...new Set(productIds)]));
  let sent = 0;
  for (const p of ps) {
    if (p.status !== "active" || (!p.madeToOrder && p.stock <= 0)) continue;
    const open = await db
      .update(s.stockAlerts)
      .set({ notifiedAt: new Date() })
      .where(and(eq(s.stockAlerts.productId, p.id), sql`${s.stockAlerts.notifiedAt} is null`))
      .returning();
    const url = `${SITE()}/product/${p.slug}`;
    for (const a of open) {
      await notify({
        event: "back_in_stock",
        ...contactTarget(a.contact),
        subject: `${p.name} is back`,
        text: `Good news! ${p.name}, which you asked about, is back in stock at GeetVastra. Pieces like this sell quickly: ${url}`,
        cta: { label: "Shop it now", url },
      });
      sent++;
    }
  }
  return sent;
}

/** Tells the owner when an order pushes ready-to-ship stock down to its low-stock level (once, when it crosses). */
export async function lowStockAlert(lines: { productId: number | null; qty: number }[]) {
  const ids = [...new Set(lines.map((l) => l.productId).filter((x): x is number => !!x))];
  if (!ids.length) return;
  const db = await getDb();
  const ps = await db.select().from(s.products).where(inArray(s.products.id, ids));
  const hit = ps.filter((p) => {
    if (p.madeToOrder) return false;
    const sold = lines.filter((l) => l.productId === p.id).reduce((a, l) => a + l.qty, 0);
    return p.stock <= p.lowStock && p.stock + sold > p.lowStock;
  });
  if (!hit.length) return;
  await notifyStaff({
    event: "low_stock",
    subject: hit.length === 1 ? `Low stock: ${hit[0].name}` : `${hit.length} products are running low`,
    text: `Running low after the latest order:\n${hit.map((p) => `• ${p.name}: ${p.stock} left${Object.keys(p.sizeStock).length ? ` (${Object.entries(p.sizeStock).map(([k, v]) => `${k} ${v}`).join(", ")})` : ""}`).join("\n")}`,
    path: "/admin/inventory",
  });
}
