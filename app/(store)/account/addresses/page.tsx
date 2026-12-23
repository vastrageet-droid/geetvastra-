import { asc, desc, eq } from "drizzle-orm";
import { AddressBook } from "@/components/store/forms";
import { requireUser } from "@/lib/auth";
import { getDb, schema as s } from "@/lib/db";

export default async function Page() {
  const u = await requireUser("/account/addresses");
  const rows = await (await getDb()).select().from(s.addresses).where(eq(s.addresses.userId, u.id)).orderBy(desc(s.addresses.isDefault), asc(s.addresses.id));
  return <AddressBook addresses={rows} />;
}
