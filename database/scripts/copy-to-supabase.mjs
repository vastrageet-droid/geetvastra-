// One-time copy of the local embedded database (PGlite, ./.data/pglite) into Supabase.
//
//   1. Put your Supabase connection string in .env.local as DATABASE_URL (Session pooler URL, port 5432).
//   2. Stop the dev server (PGlite can only be opened by one process).
//   3. npm run db:to-supabase            (refuses if Supabase already has data)
//      npm run db:to-supabase -- --replace   (empties the Supabase tables first)
//
// Creates the tables with the app's migrations, copies every table in foreign-key order keeping ids,
// resets id sequences and prints row counts from both sides. Never prints the connection string.
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";

const replace = process.argv.includes("--replace");
// paths are relative to the repo, whatever folder this runs from
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const ENV_FILE = path.join(ROOT, ".env.local");
const env = existsSync(ENV_FILE)
  ? Object.fromEntries(
      readFileSync(ENV_FILE, "utf8")
        .split(/\r?\n/)
        .filter((l) => /^[A-Z_][A-Z0-9_]*=/.test(l))
        .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^"|"$/g, "")]),
    )
  : {};
const url = process.env.DATABASE_URL || env.DATABASE_URL;
const dir = process.env.PGLITE_DIR || env.PGLITE_DIR || path.join(ROOT, "backend/.data/pglite");
if (!url) {
  console.error("DATABASE_URL is not set. Add your Supabase connection string to .env.local first.");
  process.exit(1);
}
if (!existsSync(dir)) {
  console.error(`No local database at ${dir}.`);
  process.exit(1);
}

const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
const sql = postgres(url, { max: 1, prepare: false, ssl: local ? false : "require", onnotice: () => {} });
const src = new PGlite(dir);
const q = async (text, params) => (await src.query(text, params)).rows;

try {
  console.log("→ creating tables on Supabase (migrations)…");
  await migrate(drizzle(sql), { migrationsFolder: path.join(ROOT, "database/drizzle") });

  const tables = (await q(`select table_name as t from information_schema.tables where table_schema='public' and table_type='BASE TABLE' order by 1`)).map((r) => r.t);
  // parent tables first
  const fks = await q(`select c.conrelid::regclass::text as child, c.confrelid::regclass::text as parent from pg_constraint c where c.contype='f' and c.connamespace='public'::regnamespace`);
  const order = [];
  const seen = new Set();
  const visit = (t, path = new Set()) => {
    if (seen.has(t) || path.has(t)) return;
    path.add(t);
    for (const f of fks) if (f.child === t && f.parent !== t) visit(f.parent.replace(/"/g, ""), path);
    seen.add(t);
    order.push(t);
  };
  tables.forEach((t) => visit(t));

  const busy = [];
  for (const t of order) {
    const [{ n }] = await sql`select count(*)::int as n from ${sql(t)}`;
    if (n) busy.push(`${t} (${n})`);
  }
  if (busy.length && !replace) {
    console.error(`Supabase already has data in: ${busy.join(", ")}.\nRun again with --replace to empty those tables and copy the local data over.`);
    process.exit(2);
  }
  if (busy.length) {
    console.log("→ emptying Supabase tables (--replace)…");
    await sql.unsafe(`truncate ${order.map((t) => `"${t}"`).join(", ")} restart identity cascade`);
  }

  const report = [];
  for (const t of order) {
    const cols = await q(`select column_name as c, data_type as d from information_schema.columns where table_schema='public' and table_name=$1 order by ordinal_position`, [t]);
    const json = new Set(cols.filter((c) => c.d === "json" || c.d === "jsonb").map((c) => c.c));
    const names = cols.map((c) => c.c);
    const selfRef = fks.some((f) => f.child === t && f.parent === t);
    const rows = await q(`select * from "${t}"${selfRef && names.includes("id") ? " order by id" : ""}`);
    for (let i = 0; i < rows.length; i += 200) {
      const batch = rows.slice(i, i + 200).map((r) => {
        const o = {};
        for (const c of names) {
          const v = r[c];
          o[c] = v == null ? v : json.has(c) ? JSON.stringify(v) : v instanceof Date ? v.toISOString() : v;
        }
        return o;
      });
      await sql`insert into ${sql(t)} ${sql(batch, names)}`;
    }
    // keep serial / identity counters ahead of the copied ids
    for (const c of cols) {
      const [{ s } = {}] = await sql`select pg_get_serial_sequence(${'"' + t + '"'}, ${c.c}) as s`;
      if (s) await sql.unsafe(`select setval('${s}', coalesce((select max("${c.c}") from "${t}"), 1), (select max("${c.c}") from "${t}") is not null)`);
    }
    const [{ n }] = await sql`select count(*)::int as n from ${sql(t)}`;
    report.push({ table: t, local: rows.length, supabase: n, ok: rows.length === n ? "✓" : "✗" });
  }
  console.table(report);
  const bad = report.filter((r) => r.ok !== "✓");
  console.log(bad.length ? `✗ ${bad.length} table(s) differ` : "✓ all data copied to Supabase");
  process.exitCode = bad.length ? 1 : 0;
} catch (e) {
  console.error("Copy failed:", e.message);
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 5 });
  await src.close();
}
