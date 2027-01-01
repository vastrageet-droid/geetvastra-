import { readFileSync } from "node:fs";
import { eq, sql } from "drizzle-orm";
import type { DB } from "./index";
import * as s from "./schema";

/**
 * Localhost only: gives products without photos the stand-in photos listed in backend/.data/demo-photos.json
 * ({ "<product slug>": ["/uploads/…"] }). That folder is not in git and this never runs on a hosted database,
 * so stand-ins cannot reach customers. Photos added in the admin are left alone.
 */
export async function addDemoPhotos(db: DB, file: string) {
  let photos: Record<string, string[]>;
  try {
    photos = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return; // no list, nothing to add
  }
  const bare = await db.select({ id: s.products.id, slug: s.products.slug }).from(s.products).where(sql`jsonb_array_length(${s.products.images}) = 0`);
  let n = 0;
  for (const p of bare) {
    if (!photos[p.slug]?.length) continue;
    await db.update(s.products).set({ images: photos[p.slug] }).where(eq(s.products.id, p.id));
    n++;
  }
  if (n) console.log(`[demo] stand-in photos added to ${n} products`);
}
