import { drizzle as drizzlePglite, type PgliteDatabase } from "drizzle-orm/pglite";
import * as schema from "./schema";

/**
 * Database access.
 * - DATABASE_URL set (Supabase / any Postgres): uses postgres-js.
 * - Not set: an embedded Postgres (PGlite) stored in ./.data/pglite — zero setup for local dev.
 * Migrations in ./drizzle run once per process; an empty database is seeded automatically.
 */
export type DB = PgliteDatabase<typeof schema>;

type G = { __gvDb?: Promise<DB> };
const g = globalThis as unknown as G;

async function connect(): Promise<DB> {
  const url = process.env.DATABASE_URL;
  let db: DB;
  if (url) {
    const { default: postgres } = await import("postgres");
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const { migrate } = await import("drizzle-orm/postgres-js/migrator");
    // Supabase needs TLS; prepare:false works with both its Session (5432) and Transaction (6543) poolers
    const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
    const client = postgres(url, { max: Number(process.env.DB_POOL_MAX ?? 5), prepare: false, ssl: local ? false : "require", idle_timeout: 20, connect_timeout: 15 });
    const pg = drizzle(client, { schema });
    await migrate(pg, { migrationsFolder: "drizzle" });
    db = pg as unknown as DB;
  } else {
    const { PGlite } = await import("@electric-sql/pglite");
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    const { mkdirSync } = await import("node:fs");
    const dir = process.env.PGLITE_DIR ?? "./.data/pglite";
    mkdirSync(dir, { recursive: true });
    const client = new PGlite(dir);
    db = drizzlePglite(client, { schema });
    await migrate(db, { migrationsFolder: "drizzle" });
  }
  const { seedIfEmpty } = await import("./seed");
  await seedIfEmpty(db);
  const { ensureExtras } = await import("./extras");
  await ensureExtras(db);
  return db;
}

export function getDb(): Promise<DB> {
  if (!g.__gvDb) {
    g.__gvDb = connect().catch((e) => {
      g.__gvDb = undefined;
      throw e;
    });
  }
  return g.__gvDb;
}

export { schema };
