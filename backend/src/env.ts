import { existsSync } from "node:fs";
import path from "node:path";

/**
 * Local development keeps one .env.local at the repo root, shared by all apps.
 * In production set real environment variables instead (PM2 ecosystem file, systemd, Docker, ...).
 * Variables already set in the environment always win.
 */
const root = process.env.GV_ROOT ?? path.resolve(process.cwd(), "..");
for (const f of [path.join(process.cwd(), ".env.local"), path.join(root, ".env.local"), path.join(root, ".env")]) {
  if (existsSync(f)) process.loadEnvFile(f);
}
