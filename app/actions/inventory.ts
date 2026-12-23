"use server";

import { eq, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth";
import { getDb, schema as s } from "@/lib/db";
import { setStock } from "@/lib/inventory";
import { sendRestockAlerts } from "@/lib/restock";
import { SIZES } from "@/lib/sizes";
import type { FormState } from "./auth";

const REASONS = ["restock", "count", "manual"] as const;

/** One row of the inventory table: exact counts (per size or total), low-stock level and a reason. */
export async function saveInventory(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("products");
  const id = Number(fd.get("productId"));
  if (!Number.isInteger(id)) return { error: "Unknown product." };
  const reason = REASONS.find((r) => r === fd.get("reason")) ?? "manual";
  const note = String(fd.get("note") ?? "").trim().slice(0, 120) || undefined;
  const low = Number(fd.get("lowStock"));
  const db = await getDb();
  const ok = await db.transaction(async (tx) => {
    if (fd.get("mode") === "sizes") {
      const sizes: Record<string, number> = {};
      for (const z of SIZES) {
        const v = String(fd.get(`size-${z}`) ?? "").trim();
        if (v === "") continue;
        const n = Number(v);
        if (!Number.isInteger(n) || n < 0) return false;
        sizes[z] = n;
      }
      if (!(await setStock(tx, id, { sizes }, reason, u.name, note))) return false;
    } else {
      const n = Number(fd.get("total"));
      if (!(await setStock(tx, id, { total: n }, reason, u.name, note))) return false;
    }
    if (Number.isInteger(low) && low >= 0 && low <= 999) await tx.update(s.products).set({ lowStock: low }).where(eq(s.products.id, id));
    return true;
  });
  if (!ok) return { error: "Stock must be whole numbers, 0 or more." };
  const sent = await sendRestockAlerts([id]);
  revalidatePath("/admin/inventory");
  revalidatePath("/admin/products");
  revalidatePath("/admin/alerts");
  return { ok: sent ? `Saved. Told ${sent} waiting shopper${sent === 1 ? "" : "s"} it is back.` : "Saved" };
}

/**
 * CSV stock import. Columns: sku_or_slug,size,qty  (size empty for one-size products).
 * Rows with a size switch that product to per-size stock.
 */
export async function importStock(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("products");
  const f = fd.get("file");
  if (!(f instanceof File) || f.size === 0) return { error: "Choose a CSV file." };
  if (f.size > 500_000) return { error: "The file is too large (500 KB max)." };
  const lines = (await f.text()).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (/sku|slug/i.test(lines[0] ?? "")) lines.shift();
  const db = await getDb();
  const plan = new Map<number, { sizes: Record<string, number>; total?: number }>();
  const errors: string[] = [];
  for (const [i, line] of lines.entries()) {
    const [key, size = "", qty = ""] = line.split(",").map((x) => x.trim().replace(/^"|"$/g, ""));
    const n = Number(qty);
    if (!key || !Number.isInteger(n) || n < 0) {
      errors.push(`row ${i + 1}`);
      continue;
    }
    const p = await db.query.products.findFirst({ where: or(eq(s.products.sku, key), eq(s.products.slug, key)), columns: { id: true } });
    if (!p) {
      errors.push(`row ${i + 1} (${key} not found)`);
      continue;
    }
    const e = plan.get(p.id) ?? { sizes: {} };
    const z = size.toUpperCase();
    if (z) {
      if (!(SIZES as readonly string[]).includes(z)) {
        errors.push(`row ${i + 1} (size ${size})`);
        continue;
      }
      e.sizes[z] = n;
    } else e.total = n;
    plan.set(p.id, e);
  }
  await db.transaction(async (tx) => {
    for (const [id, e] of plan) {
      if (Object.keys(e.sizes).length) await setStock(tx, id, { sizes: e.sizes }, "import", u.name, "CSV import");
      else if (e.total != null) await setStock(tx, id, { total: e.total }, "import", u.name, "CSV import");
    }
  });
  await sendRestockAlerts([...plan.keys()]);
  revalidatePath("/admin/inventory");
  revalidatePath("/admin/alerts");
  return errors.length ? { error: `Updated ${plan.size} products. Skipped ${errors.slice(0, 6).join(", ")}${errors.length > 6 ? "…" : ""}.` } : { ok: `Updated ${plan.size} products.` };
}
