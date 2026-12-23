// Bundles the API into dist/server.mjs. Our own workspace code (@gv/*, ~/*) is compiled in;
// npm packages stay external and load from node_modules at runtime.
import { build } from "esbuild";

await build({
  entryPoints: ["src/server.ts"],
  outfile: "dist/server.mjs",
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  sourcemap: true,
  tsconfig: "tsconfig.json",
  // the bundle is the production server: it refuses to start without BACKEND_SECRET, sets secure cookies, etc.
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  plugins: [
    {
      name: "external-npm",
      setup(b) {
        b.onResolve({ filter: /^[^./~]/ }, (a) => (a.path.startsWith("@gv/") || a.path.startsWith("node:") ? undefined : { path: a.path, external: true }));
      },
    },
  ],
});
console.log("built dist/server.mjs");
