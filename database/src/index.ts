import path from "node:path";
import type { PgliteDatabase } from "drizzle-orm/pglite";
import * as schema from "./schema";

/**
 * Database access.
 * - DATABASE_URL set (Supabase / any Postgres): uses postgres-js.
 * - Not set: an embedded Postgres (PGlite) stored in ./.data/pglite — zero setup for local dev.
 * Migrations in database/drizzle run once per process; an empty database is seeded automatically.
 *
 * Paths: MIGRATIONS_DIR and PGLITE_DIR can be set; by default they are found from the repo root
 * (GV_ROOT, or the parent of the folder the server is started from, e.g. backend/).
 */
const ROOT = process.env.GV_ROOT ?? path.resolve(process.cwd(), "..");
const MIGRATIONS = process.env.MIGRATIONS_DIR ?? path.join(ROOT, "database", "drizzle");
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
    // max_pipeline 1: when every connection is busy, queries wait for a free one instead of being pipelined on a
    // busy connection. Supabase's Transaction pooler stalls on pipelined queries, which hung pages on Vercel.
    const client = postgres(url, { max: Math.max(2, Number(process.env.DB_POOL_MAX) || 5), max_pipeline: 1, prepare: false, ssl: local ? false : "require", idle_timeout: 20, connect_timeout: 15 });
    const pg = drizzle(client, { schema });
    db = pg as unknown as DB;
    // Several Vercel instances can start at once: the lock lets one migrate and seed while the others wait.
    // It is a transaction lock, so it also works through Supabase's Transaction pooler.
    await client.begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(7203461)`;
      await migrate(pg, { migrationsFolder: MIGRATIONS });
      await prepare(db);
    });
    return db;
  } else {
    if (process.env.VERCEL) throw new Error("DATABASE_URL must be set on Vercel");
    const { PGlite } = await import("@electric-sql/pglite");
    const { drizzle } = await import("drizzle-orm/pglite");
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    const { mkdirSync } = await import("node:fs");
    const dir = process.env.PGLITE_DIR ?? path.join(ROOT, "backend", ".data", "pglite");
    mkdirSync(dir, { recursive: true });
    const client = new PGlite(dir);
    db = drizzle(client, { schema });
    await migrate(db, { migrationsFolder: MIGRATIONS });
  }
  await prepare(db);
  const { addDemoPhotos } = await import("./demo-photos");
  await addDemoPhotos(db, path.join(ROOT, "backend", ".data", "demo-photos.json"));
  return db;
}

/** Fills an empty database and adds anything missing. */
async function prepare(db: DB) {
  const { seedIfEmpty } = await import("./seed");
  await seedIfEmpty(db);
  const { ensureExtras } = await import("./extras");
  await ensureExtras(db);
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
