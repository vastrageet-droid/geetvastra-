import { asc, eq } from "drizzle-orm";
import { getDb, schema as s } from "@gv/db";
import { getSettings } from "./store";

export async function listStores(onlyActive = true) {
  const db = await getDb();
  const q = db.select().from(s.stores).orderBy(asc(s.stores.sortOrder), asc(s.stores.id));
  return onlyActive ? q.where(eq(s.stores.active, true)) : q;
}

/** Places a store-visit appointment can be booked at: active stores, plus the settings address if set. */
export async function storeOptions() {
  const [stores, { support }] = await Promise.all([listStores(), getSettings()]);
  const opts = stores.map((x) => `${x.name}, ${x.city}`);
  if (support.storeAddress && !opts.length) opts.push(support.storeAddress);
  return opts;
}
