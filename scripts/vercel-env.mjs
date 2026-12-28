// Prepares the environment variables for the API project on Vercel (DEPLOY.md, A2).
//   node scripts/vercel-env.mjs
// Asks for the Supabase details, checks them, makes the random keys and the admin password, then writes
// everything to .env.vercel.local (ignored by git) and copies it, ready to paste into Vercel.
// Secrets are not shown while typing and never printed.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import net from "node:net";
import path from "node:path";
import readline from "node:readline";
import tls from "node:tls";
import { fileURLToPath } from "node:url";

const FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", ".env.vercel.local");
const key = () => randomBytes(32).toString("hex");
const fail = (m) => {
  console.error("\n[X] " + m);
  process.exit(1);
};

function ask(question, secret = false) {
  return new Promise((done) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
    rl.question(question, (a) => {
      rl.close();
      if (secret) console.log(a.trim() ? "  (mil gaya, chhupa hua hai)" : "");
      done(a.trim());
    });
    if (secret) rl._writeToOutput = () => {};
  });
}

/** Asks each region's pooler whether it knows this project. Stops before any password is needed. */
async function findPooler(ref) {
  const regions = ["ap-south-1", "ap-southeast-1", "ap-southeast-2", "ap-northeast-1", "ap-northeast-2", "us-east-1", "us-east-2", "us-west-1", "us-west-2", "eu-central-1", "eu-west-1", "eu-west-2", "eu-west-3", "ca-central-1", "sa-east-1"];
  const hosts = regions.flatMap((r) => [0, 1].map((i) => `aws-${i}-${r}.pooler.supabase.com`));
  const found = await Promise.all(hosts.map((h) => knows(h, ref)));
  return hosts[found.indexOf(true)];
}

function knows(host, ref) {
  return new Promise((done) => {
    const s = net.connect(6543, host);
    const end = (v) => (s.destroy(), done(v));
    s.setTimeout(10000, () => end(false));
    s.on("error", () => end(false));
    s.on("connect", () => s.write(Buffer.from([0, 0, 0, 8, 4, 210, 22, 47]))); // Postgres "use TLS" request
    s.once("data", (d) => {
      if (d[0] !== 83) return end(false);
      const t = tls.connect({ socket: s, servername: host, rejectUnauthorized: false }, () => {
        const body = Buffer.from(`user\0postgres.${ref}\0database\0postgres\0\0`);
        const head = Buffer.alloc(8);
        head.writeInt32BE(8 + body.length);
        head.writeInt32BE(196608, 4);
        t.write(Buffer.concat([head, body]));
      });
      t.on("error", () => end(false));
      t.once("data", (r) => end(r[0] === 82)); // "R": it asks for the password, so the project is here
    });
  });
}

if (existsSync(FILE) && !process.argv.includes("--replace"))
  fail(".env.vercel.local pehle se hai. Uski keys Vercel par lag chuki ho sakti hain. Naya banana ho to: node scripts/vercel-env.mjs --replace");

const raw = await ask("1/4 Supabase ka koi bhi URL paste karo (Project URL, ya Connect window wala):\n> ");
const ref = raw.match(/([a-z0-9]{20})\.supabase\.co/)?.[1] ?? raw.match(/postgres\.([a-z0-9]{20})\b/)?.[1];
if (!ref) fail("Isme Supabase project ka naam nahi mila. https://xxxx.supabase.co jaisa URL chahiye.");
console.log("  Region dhundh raha hu...");
const host = raw.match(/[a-z0-9-]+\.pooler\.supabase\.com/)?.[0] ?? (await findPooler(ref));
if (!host) fail("Project ka pooler nahi mila. Project abhi ban raha ho to 2 minute baad dobara chalao, ya Connect > Transaction pooler wala URL paste karo.");
const region = host.match(/^aws-\d+-(.+?)\.pooler/)?.[1];
console.log(region === "ap-south-1" ? "  [OK] Region Mumbai" : `  [!] Region ${region} hai, Mumbai (ap-south-1) nahi. Site chalegi par dheemi rahegi.`);

const pass = await ask("2/4 Database password (type karte waqt dikhega nahi):\n> ", true);
if (!pass) fail("Password khaali hai.");
const secret = await ask("3/4 Supabase > Project Settings > API Keys > Secret key (dikhegi nahi):\n> ", true);
if (secret.startsWith("sb_publishable_")) fail("Ye publishable key hai. Secret key chahiye.");
const email = (await ask("4/4 Admin login ke liye email:\n> ")).toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("Email sahi nahi hai.");

const DATABASE_URL = `postgresql://postgres.${ref}:${encodeURIComponent(pass)}@${host}:6543/postgres`;
const SUPABASE_URL = `https://${ref}.supabase.co`;

if (!process.argv.includes("--no-check")) {
  console.log("\nCheck kar raha hu...");
  const { default: postgres } = await import("postgres");
  const sql = postgres(DATABASE_URL, { max: 1, prepare: false, ssl: "require", connect_timeout: 15 });
  try {
    await sql`select 1`;
    console.log("[OK] Database");
  } catch (e) {
    fail(`Database nahi juda (${e.code ?? "error"}). Password ya URL dobara dekho.`);
  } finally {
    await sql.end({ timeout: 2 }).catch(() => {});
  }
  const r = await fetch(`${SUPABASE_URL}/storage/v1/bucket`, { headers: { apikey: secret, authorization: `Bearer ${secret}` } }).catch(() => null);
  if (!r?.ok) fail(`Photo storage ne key nahi maani (${r?.status ?? "no reply"}). Secret key dobara copy karo.`);
  console.log("[OK] Photo storage");
}

const env = {
  BACKEND_SECRET: key(),
  AUTH_SECRET: key(),
  ADMIN_EMAIL: email,
  ADMIN_PASSWORD: randomBytes(15).toString("base64url"),
  SEED_DEMO: "false",
  DATABASE_URL,
  SUPABASE_URL,
  SUPABASE_SERVICE_KEY: secret,
};
const text = Object.entries(env).map(([k, v]) => `${k}=${v}`).join("\n") + "\n";
writeFileSync(FILE, text, { mode: 0o600 });
const copied = !process.argv.includes("--no-copy") && process.platform === "win32" && spawnSync("clip", { input: text }).status === 0;
console.log(`\n[OK] .env.vercel.local ban gayi${copied ? " aur block copy ho gaya: Vercel ke Environment Variables mein Ctrl+V karo" : ""}.`);
console.log("Admin password isi file mein hai. File kisi ko mat bhejna.");
process.exit(0);
