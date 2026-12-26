// Builds the API as one Vercel function (Build Output API: https://vercel.com/docs/build-output-api).
// Everything is bundled into .vercel/output, with the SQL migrations beside it, so nothing depends on
// how Vercel detects or traces the workspace. For a VPS use build.mjs instead.
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { build } from "esbuild";

const out = ".vercel/output";
const fn = `${out}/functions/api.func`;
rmSync(out, { recursive: true, force: true });
mkdirSync(fn, { recursive: true });

await build({
  entryPoints: ["src/vercel.ts"],
  outfile: `${fn}/index.mjs`,
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  tsconfig: "tsconfig.json",
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  // the embedded database is for local use only; on Vercel DATABASE_URL is required
  external: ["@electric-sql/pglite", "drizzle-orm/pglite", "drizzle-orm/pglite/migrator"],
  banner: {
    js: [
      "import { createRequire as __cr } from 'node:module';",
      "import { fileURLToPath as __f } from 'node:url';",
      "const require = __cr(import.meta.url);",
      "process.env.MIGRATIONS_DIR ??= __f(new URL('./drizzle', import.meta.url));",
    ].join("\n"),
  },
});

cpSync("../database/drizzle", `${fn}/drizzle`, { recursive: true });
const json = (file, value) => writeFileSync(file, JSON.stringify(value, null, 2));
json(`${fn}/.vc-config.json`, {
  runtime: "nodejs24.x",
  handler: "index.mjs",
  launcherType: "Nodejs",
  shouldAddHelpers: false,
  supportsResponseStreaming: true,
  maxDuration: 60,
  regions: ["bom1"], // Mumbai; keep the Supabase project in ap-south-1 (Mumbai) too
});
json(`${out}/config.json`, { version: 3, routes: [{ src: "/.*", dest: "/api" }] });
console.log(`built ${fn}`);
