# Deploying GeetVastra

Three apps, deployed separately. There are two setups: **everything on Vercel** (start here) and **API on a VPS** (later).
Moving from one to the other only changes `BACKEND_URL`; the code, database and photos stay the same.

# Setup A: everything on Vercel

| Vercel project | Root Directory | Public? |
|---|---|---|
| API | `backend` | Only answers the other two (shared key) |
| Admin | `admin` | Through the store's `/admin` |
| Store | `frontend` | Yes: your domain |

All three run in Mumbai (`bom1`), set in each folder's `vercel.json`. Leave the framework, build and install settings as detected.
Deploy in this order: API, admin, store. Set variables for **Production** only, so previews can't touch real data.

## A1. Supabase

1. Create a project in **Mumbai (ap-south-1)**.
2. **Connect → Transaction pooler** (port `6543`): this is `DATABASE_URL`. Replace `[YOUR-PASSWORD]`. (The Session pooler
   allows few connections and can run out on Vercel.)
3. **Project Settings → API / API Keys**: copy the project URL and a **secret** (or `service_role`) key. The key can read and
   change everything: it goes only into the API project, never into the store or admin.

The API creates the tables and a public storage bucket named `uploads` by itself. Return photos go in the same bucket: their names are
random, but anyone with a link can open it.

To bring over the data on your PC (including its demo orders), put the **Session pooler** string (port 5432) in `.env.local` as
`DATABASE_URL`, run `npm run db:to-supabase` **before** the API's first start, then remove it again, or local development will use the live
database. Otherwise the API fills
the empty database with the starter catalogue.

## A2. API project (`backend`)

| Name | Value |
|---|---|
| `BACKEND_SECRET` | the shared key (command below) |
| `AUTH_SECRET` | another random key |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | first admin login (used only when the database is empty) |
| `SEED_DEMO` | `false` (otherwise an empty database gets made-up orders and customers) |
| `DATABASE_URL` | Supabase Transaction pooler |
| `SUPABASE_URL`, `SUPABASE_SERVICE_KEY` | from A1, for photos and videos |
| `NEXT_PUBLIC_SITE_URL` | the store's address |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | from Firebase |

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Check `https://<api-project>.vercel.app/health`: it shows `{"ok":true}`.

## A3. Admin and store

Follow sections 2 and 3 below, with `BACKEND_URL` = `https://<api-project>.vercel.app`. No domain yet? Use the store's
`https://<store-project>.vercel.app` as `NEXT_PUBLIC_SITE_URL` in all three projects, then change it and redeploy all three when
the domain is ready.

## A4. Limits of this setup

- Login and form rate limits are counted per running copy of the API, so they are looser than on one server. Add Vercel
  Firewall rules, or move the counters to Redis, before heavy traffic.
- A request can carry at most 4.5 MB. Larger admin photos and videos therefore go from the browser straight to Supabase.

## A5. Moving the API to a VPS later

1. Do section 1 below with the **same** values as the API project (`BACKEND_SECRET`, `AUTH_SECRET`, `DATABASE_URL`, `SUPABASE_*`).
2. Change `BACKEND_URL` to `https://api.yourdomain.com` in the admin and store projects and redeploy both.
3. When it works, delete the API project on Vercel.

---

# Setup B: API on a VPS

| App | Folder | Where | Public? |
|---|---|---|---|
| Store | `frontend/` | Vercel project 1 | Yes: your domain, e.g. `geetvastra.com` |
| Admin | `admin/` | Vercel project 2 | Only through the store's `/admin` |
| API | `backend/` (+ `database/`) | VPS with PM2 + Nginx | Only to the two Vercel apps, which send the shared key |

The database is Supabase (recommended in production) or the embedded PGlite on the VPS disk.

Generate one long random key and use the **same** value as `BACKEND_SECRET` on all three:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## 1. API on the VPS

Ubuntu 22.04/24.04 with Node.js 20+ (24 recommended), git, Nginx and PM2 (`npm i -g pm2`).

```bash
git clone https://github.com/vastrageet-droid/geetvastra-.git /srv/geetvastra
cd /srv/geetvastra
npm ci
npm run build -w @gv/backend        # bundles the API into backend/dist/server.mjs
nano .env && chmod 600 .env         # settings below
pm2 start deploy/ecosystem.config.cjs --only gv-api
pm2 save && pm2 startup             # start again after a reboot
curl http://127.0.0.1:4000/health   # {"ok":true}
```

`.env` at the repo root on the VPS (the API reads it on start; see `.env.example` for every option):

```bash
NODE_ENV=production
BACKEND_SECRET=<the shared key>
AUTH_SECRET=<64 random hex chars>
ADMIN_EMAIL=you@yourdomain.com
ADMIN_PASSWORD=<strong password>
DATABASE_URL=<Supabase session pooler URI>
NEXT_PUBLIC_SITE_URL=https://geetvastra.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=<firebase project id>
# Razorpay, Delhivery, WhatsApp, MSG91, Resend keys as you get them
```

Then Nginx (section A of `deploy/nginx.conf`) for `api.geetvastra.com`, and HTTPS:

```bash
sudo cp deploy/nginx.conf /etc/nginx/sites-available/geetvastra   # keep section A only
sudo ln -s /etc/nginx/sites-available/geetvastra /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d api.geetvastra.com
sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable   # 4000 stays closed
```

Point the DNS `A` record for `api.geetvastra.com` at the VPS. If you use Cloudflare, either set it to "DNS only" or turn
on Full (strict) SSL.

**Keep backed up:** `backend/.data/uploads` (product and return photos, unless `SUPABASE_URL` is set), and `backend/.data/pglite` if you are not on Supabase.

**Updating:**

```bash
cd /srv/geetvastra && git pull && npm ci && npm run build -w @gv/backend && pm2 restart gv-api
```

Database migrations run by themselves when the API starts.

---

## 2. Admin on Vercel (deploy it before the store)

1. Vercel → Add New → Project → import the GitHub repo.
2. **Root Directory:** `admin`. Framework: Next.js (detected). Leave the install and build commands as they are: Vercel
   installs the whole workspace from the repo root.
3. **Region** (Settings → Functions): Mumbai `bom1`, or the region nearest your VPS. Every page calls the API, so
   distance adds to every page load.
4. Environment variables (Production):

   | Name | Value |
   |---|---|
   | `BACKEND_URL` | `https://api.geetvastra.com` |
   | `BACKEND_SECRET` | the shared key |
   | `NEXT_PUBLIC_SITE_URL` | `https://geetvastra.com` |

5. Deploy, and note the production URL, e.g. `https://geetvastra-admin.vercel.app`. Nobody uses this URL directly; the
   store forwards `/admin` to it.

## 3. Store on Vercel

1. Add another project from the same repo, with **Root Directory** `frontend` and the same region.
2. Environment variables:

   | Name | Value |
   |---|---|
   | `BACKEND_URL` | `https://api.geetvastra.com` |
   | `BACKEND_SECRET` | the shared key |
   | `ADMIN_ORIGIN` | the admin project's URL from step 2 |
   | `NEXT_PUBLIC_SITE_URL` | `https://geetvastra.com` |
   | `NEXT_PUBLIC_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_APP_ID` | from Firebase |

3. Deploy, then Settings → Domains → add `geetvastra.com` (and `www`).
4. Check: `https://geetvastra.com` (store), `https://geetvastra.com/admin` (admin login), and
   `https://geetvastra.com/api/search?q=suit` (goes through to the API).

`NEXT_PUBLIC_*` values are built into the page, so redeploy after changing them.

## 4. Outside services (all point at the store's domain)

- Razorpay webhook: `https://geetvastra.com/api/razorpay/webhook`. The store passes it to the API, which checks the signature.
- Delhivery status webhook: `https://geetvastra.com/api/courier/webhook`, with header `x-api-key` set to `DELHIVERY_WEBHOOK_TOKEN`.
- Firebase → Authentication → Authorized domains: add `geetvastra.com`.

---

## Option: everything on one VPS

There's no Vercel in this setup. Only the store is public; it forwards `/admin` to the admin app and calls the API
on the same machine.

```bash
cd /srv/geetvastra && npm ci && npm run build      # API + store + admin
```

Add to `.env`: `BACKEND_URL=http://127.0.0.1:4000` and `ADMIN_ORIGIN=http://127.0.0.1:3002` (plus everything from
section 1, and the Firebase keys **before** building).

```bash
pm2 start deploy/ecosystem.config.cjs && pm2 save   # gv-api, gv-store, gv-admin
```

Use section B of `deploy/nginx.conf` for `geetvastra.com` → port 3001, then `sudo certbot --nginx -d geetvastra.com -d www.geetvastra.com`.
Only ports 80/443 need to be open.

---

## Notes

- **Previews:** Vercel preview deployments of the store still forward `/admin` to the production admin. Their API calls
  use whatever `BACKEND_URL` you set for the Preview environment. Leave the variables unset for Preview if you don't want
  previews to touch real data.
- **One API process:** rate limits are kept in memory and PGlite allows one process, so run a single API instance
  (`instances: 1`). Move the rate limits to Redis before scaling out.
- **Logs:** `pm2 logs gv-api`. Every failed call is logged as `[rpc <name>]` or `[<METHOD> <path>]`.
