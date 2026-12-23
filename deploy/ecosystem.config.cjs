// PM2 process file for the VPS. From the repo root:
//   npm ci && npm run build
//   pm2 start deploy/ecosystem.config.cjs --only gv-api        # API only (store + admin on Vercel)
//   pm2 start deploy/ecosystem.config.cjs                      # everything on this VPS
//   pm2 save && pm2 startup                                    # restart on reboot
// Secrets: put them in .env at the repo root (chmod 600). The API and both Next apps read it.
const path = require("node:path");
const root = path.resolve(__dirname, "..");

module.exports = {
  apps: [
    {
      name: "gv-api",
      cwd: path.join(root, "backend"),
      script: "dist/server.mjs",
      node_args: "--enable-source-maps",
      env: { NODE_ENV: "production", BACKEND_PORT: "4000" },
      max_memory_restart: "600M",
      // one instance: the rate limits are in memory, and the embedded database (PGlite) allows one process
      instances: 1,
    },
    {
      name: "gv-store",
      cwd: path.join(root, "frontend"),
      script: path.join(root, "node_modules/next/dist/bin/next"),
      args: "start -p 3001",
      env: { NODE_ENV: "production" },
    },
    {
      name: "gv-admin",
      cwd: path.join(root, "admin"),
      script: path.join(root, "node_modules/next/dist/bin/next"),
      args: "start -p 3002",
      env: { NODE_ENV: "production" },
    },
  ],
};
