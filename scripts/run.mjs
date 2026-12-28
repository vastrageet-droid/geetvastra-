import { spawn } from "node:child_process";

const APPS = [
  ["api", "@gv/backend", "\x1b[35m"],
  ["store", "@gv/frontend", "\x1b[36m"],
  ["admin", "@gv/admin", "\x1b[33m"],
];

/** Starts `npm run <script>` in each app (one name for all, or one per app), prefixes their output, and stops them all together. */
export function run(script) {
  const kids = APPS.map(([name, pkg, color]) => {
    const child = spawn("npm", ["run", typeof script === "string" ? script : script[name], "-w", pkg], { shell: true, env: process.env });
    const tag = `${color}${name.padEnd(5)}\x1b[0m │ `;
    const pipe = (stream, out) => {
      let buf = "";
      stream.on("data", (d) => {
        buf += d;
        const lines = buf.split(/\r?\n/);
        buf = lines.pop();
        for (const l of lines) out.write(tag + l + "\n");
      });
    };
    pipe(child.stdout, process.stdout);
    pipe(child.stderr, process.stderr);
    child.on("exit", (code) => {
      console.log(`${tag}exited (${code ?? "signal"})`);
      stopAll();
    });
    return child;
  });
  let stopping = false;
  function stopAll() {
    if (stopping) return;
    stopping = true;
    for (const k of kids) if (k.exitCode === null) k.kill();
    setTimeout(() => process.exit(0), 500);
  }
  process.on("SIGINT", stopAll);
  process.on("SIGTERM", stopAll);
}
