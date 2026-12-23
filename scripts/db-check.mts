import { getDb, schema } from "../lib/db/index";
import { count } from "drizzle-orm";
const db = await getDb();
for (const t of ["products","categories","users","orders","events","reviews"] as const) {
  const [{ n }] = await db.select({ n: count() }).from((schema as any)[t]);
  console.log(t, n);
}
process.exit(0);
