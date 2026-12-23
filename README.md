# GeetVastra — designer salwar suits store

A B2C store for salwar suits, sharara sets and anarkalis, with its own admin panel.
Next.js 16 + TypeScript + Tailwind 4 + Framer Motion on the front, an Express API on the back,
Postgres (Supabase, or embedded PGlite locally) through Drizzle ORM.

## Project layout

The code is split so each part deploys on its own:

| Folder | Package | What it is | Deploys to |
|---|---|---|---|
| `frontend/` | `@gv/frontend` | Customer store (Next.js). Pages, cart, checkout UI. Never touches the database. | Vercel |
| `admin/` | `@gv/admin` | Admin panel (Next.js), shown under `/admin` on the store's domain. | Vercel |
| `backend/` | `@gv/backend` | Express API: all business logic, auth, payments, shipping, messages, uploads. The only part that talks to the database. | VPS |
| `database/` | `@gv/db` | Drizzle schema, migrations (`database/drizzle/`), connection, seed, Supabase copy script. Used by the API. | (with the API) |
| `shared/` | `@gv/shared` | Code both sides use: types, prices/sizes/returns rules, UI pieces (logo, product art, order view), the API client. | (bundled into each app) |

How a request flows:

```
browser ──► store (Next.js, :3001) ──server-to-server──► API (Express, :4000) ──► Postgres
              │  /admin/* is forwarded to
              ▼
            admin (Next.js, :3002) ──server-to-server──► API
```

- The browser only ever talks to the store's domain. `/admin`, `/admin/*` and `/api/admin/*` are forwarded to the
  admin app (Next.js multi-zones), so both share one domain and one login cookie. The admin's assets load from `/admin-static`.
- The store and admin call the API from their servers, never from the browser, with the shared key `BACKEND_SECRET`
  (header `x-gv-key`). The API refuses every other request.
- Server actions and page data go to `POST /rpc/<module>.<function>` (e.g. `actions/store.placeOrder`,
  `loaders/admin.orders`). Only the functions listed in `backend/src/registry.ts` can be called. Every action and every
  page loader checks the user and their permission itself.
- Webhooks, uploads, CSV exports and search keep their old URLs on the store. Those routes pass the request through
  to the API (`shared/src/forward.ts`).
- The store/admin side of the API is generated: after adding or renaming an action or loader in `backend/src/actions`
  or `backend/src/loaders`, run `npm run gen:clients`.

## Run it locally

```bash
npm install
cp .env.example .env.local   # then set AUTH_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm run dev
```

This starts all three: open **http://localhost:3001** (the store; the admin is at http://localhost:3001/admin).
The API runs on :4000 and the admin app on :3002 behind the store. One `.env.local` at the repo root serves all three.

| Command | Does |
|---|---|
| `npm run dev` | API + store + admin in watch mode |
| `npm run build` / `npm start` | Production build of all three / run them (needs `BACKEND_SECRET`) |
| `npm run typecheck` | Type-check every package |
| `npm run gen:clients` | Regenerate the store/admin API wrappers from the backend |
| `npm run db:generate` | New migration after changing `database/src/schema.ts` |
| `npm run db:to-supabase` | Copy the local database to Supabase |
| `npm run images` | Refresh the photo map from `frontend/public/images` |

Run one app alone with `npm run dev -w @gv/backend` (or `@gv/frontend`, `@gv/admin`).

## Deploy: store + admin on Vercel, API on a VPS

See [DEPLOY.md](DEPLOY.md) for the full steps (Vercel projects, PM2 + Nginx on the VPS, environment variables,
webhooks, and an everything-on-one-VPS option).

## Store, accounts and admin

Everything runs with zero setup: without `DATABASE_URL` the app uses an embedded Postgres
(PGlite) in `backend/.data/pglite`, runs the migrations in `database/drizzle/` and seeds 64 products, 6 categories,
two coupons and (unless `SEED_DEMO=false`) 60 days of demo customers, orders, reviews and traffic. Delete `backend/.data/pglite` (with the dev server stopped) to re-seed from scratch.
Set `DATABASE_URL` to a Supabase / Postgres URL to use a real database instead.

### Moving to Supabase

1. Create a project at supabase.com (region: Mumbai `ap-south-1` for Indian shoppers) and note the database password.
2. **Connect → Session pooler** → copy the URI into `.env.local` as `DATABASE_URL` (put the password in place of `[YOUR-PASSWORD]`).
   Use the pooler, not the direct connection: the direct host is IPv6-only and many Indian ISPs are IPv4-only.
3. Stop the dev server, then copy the local data across: `npm run db:to-supabase`.
   It creates the tables from `database/drizzle/`, copies every table (ids kept, sequences reset) and prints row counts from both sides.
   It refuses if Supabase already has data; `npm run db:to-supabase -- --replace` empties those tables first.
4. `npm run dev` — the app now reads and writes Supabase (TLS on). Skip step 3 to start from a freshly seeded catalogue instead.

The API runs as a long-lived server on the VPS, so the **Session pooler** URI is right there too. Uploaded photos are saved on the
VPS disk (`backend/.data/uploads`) and served at `/uploads/<file>`: include that folder in backups.

Copy `.env.example` to `.env.local` and set `AUTH_SECRET`, `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
The admin account is created from those on first seed. Staff log in at `/login` under “Staff or older account” (email + password) and land on `/admin`.

### Customer login (mobile OTP)

Shoppers browse, fill the bag and build a wishlist without an account. They are asked to log in
only at checkout, or when they tap the profile icon. Login is a 6-digit OTP sent to their mobile;
a new number creates the account, then asks for a name and an optional email.

- **Firebase (real SMS):** set the four `NEXT_PUBLIC_FIREBASE_*` keys from `.env.example`, enable the
  *Phone* provider and add your domain to *Authorized domains*. The browser runs Firebase's
  invisible reCAPTCHA and `signInWithPhoneNumber`. The server verifies the Firebase ID token against
  Google's public keys (`backend/src/lib/firebase.ts`, no service account needed) and issues the normal session cookie.
  To test without SMS cost, add numbers under *Phone numbers for testing* in the Firebase console.
- **Without Firebase keys (local dev):** the code is shown on screen in a yellow “Development mode” box.
  A production build refuses phone login until the keys are set.
- A guest's wishlist (kept in the browser) is merged into the account on login.

**Storefront:** `/shop` with filters, sort and pagination, `/category/[slug]`, `/product/[slug]`
(gallery with zoom, variants, delivery date and COD check by pincode, “notify me” when sold out,
reviews with verified-buyer badges and helpful votes, related items, recently viewed, JSON-LD),
search (Ctrl+K), guest wishlist, cart with free-shipping progress, checkout (OTP login, available
offers, coupons, gift wrap and message, COD or test-mode online payment, server-side pricing,
atomic stock reservation), order tracking, printable GST invoice (`/invoice/[number]`), buy again,
returns and exchanges, `/account` (profile, orders, returns, address book, delete account),
floating WhatsApp chat, about, contact, policies, 404, `sitemap.xml`, `robots.txt` and a web app manifest.

**Admin (`/admin`):**
- Dashboard and analytics: revenue per day, KPIs against the previous period, conversion funnel, top products and categories, searches, and status and payment mix.
- Day-to-day management: orders (status, payment, tracking, timeline note, CSV export, stock restored on cancel), returns and exchanges (approve, pickup, refund; a refund restocks and closes the order), products (photo upload, inline stock, publish/draft, CSV export), back-in-stock requests and categories.
- Customer-facing records: customers (lifetime value, block/unblock), coupons, review moderation, and messages and newsletter subscribers.
- **Homepage:** every homepage section is edited from the admin. You can change the order, show or hide sections, and edit headings, the hero, the ticker, the intro curtain, the Ten Muses scrolling line and the footer (headline, link columns, newsletter text, social links and copyright; `{year}` becomes the current year).
  - Each section shows real products, picked from the catalogue and put in order.
  - A section can carry its own photo or video uploads, plus extras such as card colours, look hotspots and reel captions.
  - Changes go live as soon as you save, and any section can be reset to the original. The content is stored under `settings.key = "home"` (see `backend/src/lib/home.ts`).
- Admin only: staff and roles, the activity log and store settings (shipping, COD, GST, return window, WhatsApp number).

**Roles:** `admin` can do everything. `sub_admin` sees only the sections ticked in
*Staff & roles* (`shared/src/permissions.ts`); every admin page **and** server action checks the
permission on the server (`requireStaff`). Settings, staff and the activity log are admin-only.
Uploaded photos go to `backend/.data/uploads` and are served from `/uploads/<file>`.

| Folder | What |
|---|---|
| `database/src/` | Drizzle schema, connection (PGlite / postgres-js), seed |
| `backend/src/lib/` | Auth, catalogue, pricing, inventory, payments, shipping, messages, analytics |
| `backend/src/actions/` | Server actions (auth, store, admin), called over RPC |
| `backend/src/loaders/` | Page data for the store and admin pages |
| `backend/src/routes/` | Webhooks, uploads, CSV exports, search |
| `frontend/app/(store)/` | Storefront pages |
| `admin/app/admin/` | Admin panel |
| `frontend/components/`, `admin/components/` | UI for each side |

## Real photos and video

Drop a photo into `frontend/public/images/` named after its key and it replaces the SVG art automatically
(`npm run dev` / `npm run build` regenerate `shared/src/images.ts`; run `npm run images` to refresh by hand).

| Key | Where | Format |
|---|---|---|
| `hero` | Hero background | 16:9 photo |
| `drape` | Feel the drape centre | 16:9 photo |
| `look-1` … `look-8` | Try the Look | 2:3 **transparent PNG** cut-out |
| `silk-<id>` | Pick a Silk cards (ids in `PICK_SILKS`) | 2:3 transparent PNG |
| `rack-<id>` | The Rack (ids in `RACK`) | 2:3 transparent PNG, garment on hanger |
| `muse-<id>` | Ten Muses, drape side columns, reels | 3:4 photo |
| `reel-<id>` | Optional 9:16 override for a reel | 9:16 photo |
| `bridal-<id>` | Bridal arch cards | 3:4 photo |

Example: `frontend/public/images/silk-koorai-check.png`, `frontend/public/images/muse-m3.jpg`.
`frontend/scripts/photo-prompts.json` holds a ready prompt for all 54 keys (model, aspect ratio, prompt).

For the "Feel the drape" video, add a clip to `frontend/public/videos/` and set `DRAPE_VIDEO` at the top of
`frontend/components/story.tsx`.

Online payment uses Razorpay when `RAZORPAY_KEY_ID`/`RAZORPAY_KEY_SECRET` are set (see below).

## Suits catalogue (Dec 2026)

GeetVastra now sells salwar suits, sharara/gharara sets, anarkalis, palazzo and co-ord sets, dupattas and accessories.

- **Sizes:** XS–3XL plus **Custom**. The shopper enters bust, waist and hip (required) and optional lengths and sleeves. The size and measurements travel as the order line's `variant` text, so the tailor sees them on the admin order and the invoice.
- **Made to order:** made-to-order products never run out of stock and show a dispatch date. Ready-to-ship products use stock. Both are set per product in Admin → Products → "Sizes & making".
- **Size chart** on every product page (inches/cm) and at `/policies/size-guide`. FAQs are at `/policies/faq`.
- **Safety net for sizes:** quick-add from cards asks for a size. Any sized line without a size (for example from a bundle) must be fixed in the bag, and the server rejects orders without a valid size.
- **Appointments** (`/appointments`): video call or store visit, 6 slots a day, no Sundays, up to 45 days ahead. Admin → Appointments (messages permission) confirms them and opens WhatsApp. Set the studio address in Admin → Settings to enable store visits.
- **Shop filters:** size, fabric, work style, occasion, price and "ready to ship only".

## Brand features (Dec 2026)

- **Logins are separate.** Customers use mobile OTP at `/login`. Staff use email + password at `/admin/login`, and every `/admin` page sends anyone else there. Staff credentials are refused on the customer page and the other way round.
- **Demo customer (development only).** `/login` shows "Continue as demo customer" when Firebase isn't configured and `NODE_ENV` isn't production. The account (Simran Kaur, seeded in `database/src/extras.ts`) has 3 orders (delivered, shipped, custom-stitched), 2 addresses, a wishlist, 363 points, gift cards `GV-DEMO-GIFT` and `GV-DEMO-2000`, a confirmed styling call and a review.
- **Razorpay** (`backend/src/lib/razorpay.ts`, `backend/src/lib/payments.ts`, `/api/razorpay/webhook`). The order is created first, then Razorpay Checkout opens. The signature is verified on the server, and the webhook is a safety net if the browser closes. An unpaid online order shows "Pay now" on its page. Without keys the old test-mode payment is used.
- **Order updates** (`backend/src/lib/notify.ts`). Messages go out for order placed / confirmed / packed / shipped / delivered / cancelled, returns, appointments and gift cards. Every message is stored in the `notifications` outbox and sent through WhatsApp Cloud API, MSG91 SMS or Resend email when their keys are set. Until WhatsApp is connected, Admin → Notifications offers "Open in WhatsApp" plus "Mark sent".
- **Spend more, save more.** Tiers default to ₹2,200 off above ₹28,000, up to ₹12,000 off above ₹1,75,000. They apply automatically, don't stack with coupons (the bigger saving wins), and the bag shows "Add ₹X more to save ₹Y". Edit them in Admin → Offers & points.
- **GeetVastra Points.** 1 point = ₹1. New accounts get a welcome bonus, points are earned per ₹100 paid on delivery, and they can pay up to 20% of an order. A cancel or return gives back the points used and takes back the points earned. Staff can adjust points on a customer's page.
- **Gift cards.** Customers buy them at `/gift-cards` (online payment) and they are sent by WhatsApp/SMS/email. Redeem with a code at checkout; partial use keeps the balance, and a cancel restores it. Admin → Gift cards issues and disables cards.
- **Homepage.** Four new sections in Admin → Homepage: Customer love (fills itself from approved 4–5★ reviews), Real Brides, Celebrity Closet and Press. The last three stay hidden until you add real photos or coverage with permission.
- **Journal** (`/journal`): guides and lookbooks with "Shop the look". It is managed in Admin → Journal and included in the sitemap with Article JSON-LD.
- **Stores** (`/stores`): store locator with ClothingStore JSON-LD, managed in Admin → Stores. Store-visit appointments pick from these stores. The seeded "GeetVastra Studio (sample)" has a placeholder address, and production hides it: replace it before launch.

## Commerce: stock, sales, coupons, shipping (Dec 2026)

- **Inventory** (`/admin/inventory`): stock per size for ready-to-ship pieces (or one total), low-stock alert level, a movement log for every change (`/admin/inventory/[id]`), CSV export and CSV import (`sku_or_slug,size,qty`). Orders reserve stock per size; cancellations and returns put it back (`backend/src/lib/inventory.ts`). On the product page, sold-out sizes are struck through and Custom is hidden for size-tracked pieces.
- **Products**: SKU, weight, HSN code, duplicate, and bulk actions on the product list (publish/draft, feature, move category, change price by %, delete).
- **Sales** (`/admin/sales`): scheduled % off for everything, chosen categories or chosen products. While a sale is live it shows a banner and countdown in the announcement bar, a timer on the product page, and the `/sale` page. When it ends, prices go back to normal, unless someone edited a price during the sale (`backend/src/lib/sales.ts`).
- **Homepage editor** now also controls the announcement bar, the store menu links and the homepage SEO title/description.
- **Coupons**: percent, flat or free shipping; limited to categories or products; first order only; uses per customer; start date; hidden (not listed at checkout); custom checkout label.
- **Shipping**:
  - Express delivery option at checkout (fee and days are set in Settings), and a COD cap.
  - `/admin/shipments` queue with express orders first.
  - On each order: book with Delhivery (Surface, or Express if the customer chose it; gets the AWB, requests pickup, makes the label) or record an AWB booked in the Delhivery panel / any other courier.
  - Printable packing slip and address label (`/admin/orders/[number]/slip`).
  - Customers see the courier, AWB and a "Track shipment" link.
  - Pincode check on the product page uses Delhivery's serviceability API when connected.
  - Tracking: "Refresh tracking" on the order, plus a status push webhook at `/api/courier/webhook` (Delhivery enables it on request).
  - Env vars: `DELHIVERY_TOKEN`, `DELHIVERY_STAGING`, `DELHIVERY_WEBHOOK_TOKEN` (`backend/src/lib/delhivery.ts`). Without them everything works manually.
- **Refunds**: Razorpay refunds (full or partial) from the order page. For COD and test-mode orders, record the UPI or bank reference instead.
- **Invoice**: GSTIN and registered address from Settings, and an HSN column. The Settings page shows which integrations are connected (Razorpay test vs live, Delhivery, WhatsApp, email).

## Security (Dec 2026)

- **Headers** (`frontend/proxy.ts`, `admin/proxy.ts`, each app's `next.config.ts`):
  - A strict Content-Security-Policy with a per-request nonce and `strict-dynamic`; only Razorpay and Firebase are allowed as outside sources.
  - X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, HSTS (production), and no `X-Powered-By`.
  - Personal pages (account, orders, invoices, admin) are sent `no-store` and `noindex`.
- **Rate limits** (`shared/src/ratelimit.ts` and `backend/src/lib/ratelimit.ts`, in memory):
  - Per IP on all form posts, logins and public APIs.
  - Per account on passwords: 5 wrong tries lock that account for 15 minutes.
  - Per phone on OTP send and verify, checked on the server so a replayed cookie can't reset it.
  - Also on gift-card lookups, reviews, messages, newsletter sign-ups, stock alerts, pincode checks, appointments and orders.
  - With more than one server instance, move the store to Redis (e.g. Upstash).
- **Sessions:**
  - Staff sessions last 12 hours and customer sessions 30 days.
  - Each user has a `session_version`. Changing a password, blocking a user, removing staff or changing a role signs that person out on every device.
  - Staff logins and failed staff logins are recorded in the activity log.
- **Order privacy:** guest order and invoice links use an HMAC-signed `gv_orders` cookie. Order numbers and gift-card codes come from a crypto RNG, so they can't be guessed.
- **Input checks:**
  - Login `next` targets must be same-site paths.
  - Admin-set links can't be `javascript:` or `//host`.
  - Uploads are checked by their file bytes (magic bytes), not the browser's claimed type, and served with `nosniff` and a sandbox CSP.
  - CSV exports are guarded against formula injection.
  - Cart and search inputs have size limits.
- **Money:**
  - When a customer cancels an order paid through Razorpay, the refund is sent automatically. If the refund fails, the order shows up in the admin's Refund panel instead of being wrongly marked refunded.
  - Coupon usage limits can't be overrun by orders placed at the same moment.
- The demo-customer login never runs in production. Never set `DEV_OTP=1` on a live site.

## Storefront UX

- **Header** (`frontend/components/store/mega-nav.tsx`):
  - Real pages with smooth dropdowns. Shop opens a large panel with categories, shop-by links, occasions, a Featured column (the Admin → Homepage "Store menu" links) and a promo card. Services and Help are smaller panels.
  - The panel slides from one menu to the next. On mobile the menu is an accordion drawer.
- **Smooth scroll:** Lenis (`frontend/components/smooth-scroll.tsx`). Not used in the admin; respects "reduce motion".
- **Listing:** search-as-you-type in the filters, removable active-filter chips, pagination with previous/next and "…", "Showing X–Y of Z", and a filters toggle on mobile.
- The homepage background video only loads when it's about to come into view.
