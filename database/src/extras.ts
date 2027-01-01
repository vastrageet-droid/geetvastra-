import { count, eq, inArray, sql } from "drizzle-orm";
import { istDate } from "@gv/shared/appointments";
import { DEFAULT_LOYALTY, DEFAULT_TIERS } from "@gv/shared/offers";
import type { DB } from "./index";
import * as s from "./schema";

/**
 * Data added after the first catalogue seed. Runs on every start and only fills what is missing,
 * so existing databases pick it up without a reset.
 */
export const DEMO_PHONE = "+919999900001";

export async function ensureExtras(db: DB) {
  await db
    .insert(s.settings)
    .values([
      { key: "tiers", value: DEFAULT_TIERS },
      { key: "loyalty", value: DEFAULT_LOYALTY },
    ])
    .onConflictDoNothing();
  await seedPosts(db);
  await seedStores(db);
  await seedDemoCustomer(db);
  await addStyles(db);
  // the footer sign-up now takes a mobile number, so its old starting title no longer fits
  await db.execute(sql`update settings set value = jsonb_set(value, '{footer,newsletter,title}', '"Hear about new suits first"') where key = 'home' and value #>> '{footer,newsletter,title}' = 'New suits by email'`);
}

/* ---------- Styles and menu added with the larger header ---------- */
const STYLES = [
  { slug: "chogas", name: "Chogas", description: "Long open layers over a kurta, hand embroidered.", sortOrder: 9 },
  { slug: "kaftans", name: "Kaftans", description: "Easy, flowing kaftans for the evening.", sortOrder: 10 },
  { slug: "lehengas", name: "Lehengas", description: "Lehenga sets for the bride and her family.", sortOrder: 11 },
  { slug: "sarees", name: "Sarees", description: "Hand-embroidered sarees with stitched blouses.", sortOrder: 12 },
  { slug: "luxury-pret", name: "Luxury Pret", description: "Lighter pieces, ready for lunches and evenings out.", sortOrder: 13 },
  { slug: "kids", name: "Kids", description: "Little suits to match the grown-ups.", sortOrder: 14 },
];
const OLD_LINKS = "New in,Shaadi edit,Ready to ship,Journal";

/** Runs once per database, so a category or link the admin removes later stays removed. */
async function addStyles(db: DB) {
  const first = await db.insert(s.settings).values({ key: "styles_v2", value: true }).onConflictDoNothing().returning({ key: s.settings.key });
  if (!first.length) return;
  await db.insert(s.categories).values(STYLES).onConflictDoNothing();
  // a menu saved with the old starting links moves to the new ones; an edited menu is left alone
  const home = await db.query.settings.findFirst({ where: eq(s.settings.key, "home") });
  const value = home?.value as { nav?: { links?: { label: string }[] } } | undefined;
  if (value?.nav?.links?.map((l) => l.label).join() === OLD_LINKS) {
    const { nav: _, ...rest } = value;
    await db.update(s.settings).set({ value: rest }).where(eq(s.settings.key, "home"));
  }
}

/* ---------- Journal ---------- */
const POSTS: (typeof s.posts.$inferInsert)[] = [
  {
    slug: "how-to-measure-for-a-custom-suit",
    type: "blog",
    title: "How to measure yourself for a custom suit",
    excerpt: "Eight measurements, one tape and ten minutes. Here's how to take them so your suit fits the first time.",
    cover: "measure",
    products: [],
    body: `Every GeetVastra suit can be stitched to your measurements at no extra cost. Take them over a thin top, standing straight, with the tape snug but not tight.

## The eight measurements
- **Bust**: around the fullest part of the chest, tape level across the back.
- **Waist**: around the narrowest part, usually just above the navel.
- **Hip**: around the fullest part of the hips, about 8 inches below the waist.
- **Shoulder**: from one shoulder tip to the other, across the back.
- **Kurta length**: from the highest point of the shoulder down to where you want the kurta to end.
- **Sleeve length**: from the shoulder tip down to where you want the sleeve to end.
- **Bottom length**: from the waist down to the ankle (or where you want the salwar, sharara or palazzo to end).
- **Height**: without footwear. It helps us balance the kurta and dupatta proportions.

## Three tips from our masters
1. Measure twice. If two readings differ, use the larger one: we can always take a suit in at your local tailor.
2. Wear the bra you'll wear with the suit when measuring the bust.
3. Not sure? Book a free video call and our stylist will measure you live.

Add the numbers on any product page under **Custom**, or pick a standard size and add a note for small changes.`,
  },
  {
    slug: "what-to-wear-to-every-wedding-function",
    type: "blog",
    title: "What to wear to every wedding function",
    excerpt: "From a mehendi afternoon to the reception night: silhouettes, colours and fabrics that work for each one.",
    cover: "functions",
    products: ["haldi-gota-sharara", "mehendi-green-sharara", "bandhej-sangeet-set", "sindoor-bridal-suit", "ivory-chikankari-suit"],
    body: `A North Indian wedding is four or five events, each with its own mood. Here is how we'd dress for each.

## Haldi
Yellow is expected but not compulsory. Choose a light **mul cotton or cotton-silk suit** you don't mind getting stained, with a short kurta and a breezy dupatta.

## Mehendi
You'll be sitting for hours, so pick a **sharara or palazzo set** that lets you sit cross-legged. Greens, mint and lime with gota patti look beautiful in daylight.

## Sangeet
This is the one where you dance. A **flared anarkali** or a short kurta with a sharara moves well. Go for mirror work or sequins that catch the light.

## Wedding
Rich fabrics and deeper colours: **silk velvet, raw silk, zari and dabka**. Rani pink, maroon, emerald and royal blue all photograph well at night.

## Reception
Softer and more polished: pastel **organza** or ivory with fine embroidery, and lighter jewellery.

Not sure which to pick? Our stylists can put a full wedding wardrobe together over a free video call.`,
  },
  {
    slug: "shaadi-season-lookbook",
    type: "lookbook",
    title: "The Shaadi season lookbook",
    excerpt: "Six looks for the bride's side, styled with maang tikkas, jhumkas and potlis.",
    cover: "lookbook",
    products: ["maroon-anand-karaj-suit", "sindoor-bridal-suit", "rani-pink-patiala", "maang-tikka", "jhumka-earrings", "embroidered-potli"],
    body: `Our Shaadi edit is cut for long days and late nights: soft linings, deep hems you can let down, and dupattas light enough to drape all evening.

## Styling notes
- Pair a heavily embroidered kurta with a **plain dupatta**, or a plain kurta with a **phulkari or gota dupatta**. Never both heavy.
- A **maang tikka** frames the face in photos; keep earrings smaller when you wear one.
- **Potlis** hold a phone, a lipstick and shagun envelopes, and finish the look better than a clutch.

Shop the pieces below, or book a call and we'll style the whole family.`,
  },
];

async function seedPosts(db: DB) {
  const [{ n }] = await db.select({ n: count() }).from(s.posts);
  if (n > 0) return;
  // Only link products that exist in this catalogue.
  const slugs = [...new Set(POSTS.flatMap((p) => p.products ?? []))];
  const have = new Set((slugs.length ? await db.select({ slug: s.products.slug }).from(s.products).where(inArray(s.products.slug, slugs)) : []).map((r) => r.slug));
  const now = Date.now();
  await db.insert(s.posts).values(
    POSTS.map((p, i) => ({ ...p, products: (p.products ?? []).filter((x) => have.has(x)), status: "published" as const, publishedAt: new Date(now - (i + 1) * 9 * 864e5) })),
  );
}

/* ---------- Store locator ---------- */
async function seedStores(db: DB) {
  const [{ n }] = await db.select({ n: count() }).from(s.stores);
  if (n > 0) return;
  // A sample so the page isn't empty in development. Replace it in Admin → Stores before launch.
  await db.insert(s.stores).values({
    name: "GeetVastra Studio (sample)",
    address: "Sample address: edit or delete this store in Admin → Stores",
    city: "Jaipur",
    phone: "",
    hours: "Mon–Sat, 11 AM – 8 PM",
    mapUrl: "",
    sortOrder: 1,
    active: process.env.NODE_ENV !== "production",
  });
}

/* ---------- Demo customer (development only) ---------- */
async function seedDemoCustomer(db: DB) {
  if (process.env.NODE_ENV === "production" && process.env.DEV_OTP !== "1") return;
  const existing = await db.query.users.findFirst({ where: eq(s.users.phone, DEMO_PHONE) });
  if (existing) return;
  const prods = await db.select().from(s.products).limit(40);
  if (prods.length < 6) return;
  const suits = prods.filter((p) => p.kind !== "jewellery" && p.kind !== "dupatta");
  const acc = prods.filter((p) => p.kind === "jewellery");

  const [u] = await db
    .insert(s.users)
    .values({ name: "Simran Kaur (Demo)", phone: DEMO_PHONE, phoneVerified: true, email: "demo.customer@example.com", role: "customer", lastLoginAt: new Date() })
    .returning();
  const home = { name: "Simran Kaur", phone: "9999900001", line1: "House 24, Sector 9", line2: "Near Rose Garden", city: "Chandigarh", state: "Chandigarh", pincode: "160009" };
  await db.insert(s.addresses).values([
    { userId: u.id, ...home, isDefault: true },
    { userId: u.id, name: "Simran Kaur", phone: "9999900001", line1: "Flat 1102, Tower B, DLF Phase 5", line2: null, city: "Gurugram", state: "Haryana", pincode: "122009", isDefault: false },
  ]);
  await db
    .insert(s.wishlist)
    .values(suits.slice(4, 9).map((p) => ({ userId: u.id, productId: p.id })))
    .onConflictDoNothing();

  const day = 864e5;
  const now = Date.now();
  type Line = { p: (typeof prods)[number]; variant: string | null; qty: number };
  const orders: { number: string; ago: number; status: s.OrderStatus; pay: "cod" | "online"; paid: boolean; lines: Line[]; tracking?: string; trail: [s.OrderStatus, number, string][] }[] = [
    {
      number: "GV-DEMO01",
      ago: 34,
      status: "delivered",
      pay: "online",
      paid: true,
      lines: [
        { p: suits[0], variant: "Size M", qty: 1 },
        { p: acc[0] ?? suits[1], variant: null, qty: 1 },
      ],
      trail: [
        ["pending", 34, "Order placed"],
        ["confirmed", 34, "Payment received (test mode)"],
        ["packed", 25, "Stitched and quality-checked"],
        ["shipped", 24, "Tracking: DEMO-BLUEDART-55102"],
        ["delivered", 21, "Delivered"],
      ],
    },
    {
      number: "GV-DEMO02",
      ago: 6,
      status: "shipped",
      pay: "cod",
      paid: false,
      tracking: "DEMO-DELHIVERY-88231",
      lines: [{ p: suits[2], variant: "Size L", qty: 1 }],
      trail: [
        ["pending", 6, "Order placed"],
        ["confirmed", 6, "Confirmed on call"],
        ["packed", 2, "Packed"],
        ["shipped", 1, "Tracking: DEMO-DELHIVERY-88231"],
      ],
    },
    {
      number: "GV-DEMO03",
      ago: 2,
      status: "confirmed",
      pay: "online",
      paid: true,
      lines: [{ p: suits[3], variant: 'Custom · Bust 36" · Waist 30" · Hip 39" · Shoulder 14.5" · Kurta 44" · Sleeve 18" · Bottom 38" · Height 64" · Note: Slightly longer sleeves', qty: 1 }],
      trail: [
        ["pending", 2, "Order placed"],
        ["confirmed", 2, "Payment received (test mode)"],
      ],
    },
  ];
  let earned = 0;
  for (const o of orders) {
    const subtotal = o.lines.reduce((a, l) => a + l.p.price * l.qty, 0);
    const shipping = subtotal >= 10000 ? 0 : 199;
    const created = new Date(now - o.ago * day);
    const [row] = await db
      .insert(s.orders)
      .values({
        number: o.number,
        userId: u.id,
        email: u.email ?? "",
        address: { ...home, line2: home.line2 },
        subtotal,
        shipping,
        total: subtotal + shipping,
        paymentMethod: o.pay,
        paymentStatus: o.paid ? "paid" : "pending",
        status: o.status,
        tracking: o.tracking ?? (o.status === "delivered" ? "DEMO-BLUEDART-55102" : null),
        createdAt: created,
        updatedAt: new Date(now - o.trail[o.trail.length - 1][1] * day),
      })
      .returning();
    await db.insert(s.orderItems).values(o.lines.map((l) => ({ orderId: row.id, productId: l.p.id, name: l.p.name, variant: l.variant, price: l.p.price, qty: l.qty, color: l.p.colors.body })));
    await db.insert(s.orderEvents).values(o.trail.map(([status, ago, note], i) => ({ orderId: row.id, status, note, createdAt: new Date(now - ago * day + i * 6e5) })));
    if (o.status === "delivered") {
      const pts = Math.floor(row.total / 100);
      earned += pts;
      await db.insert(s.loyalty).values({ userId: u.id, points: pts, reason: "earned", orderId: row.id, note: `Order ${o.number}`, createdAt: new Date(now - 21 * day) });
    }
  }
  await db.insert(s.loyalty).values({ userId: u.id, points: 250, reason: "welcome", note: "Welcome to GeetVastra", createdAt: new Date(now - 40 * day) });

  // A gift card she bought for her sister, and one she received.
  await db
    .insert(s.giftCards)
    .values([
      { code: "GV-DEMO-GIFT", initial: 5000, balance: 5000, purchaserId: u.id, recipientName: "Harleen", recipientContact: "+919999900002", message: "Happy birthday, Harry!", status: "active", expiresAt: new Date(now + 330 * day), createdAt: new Date(now - 35 * day) },
      { code: "GV-DEMO-2000", initial: 2000, balance: 2000, purchaserId: null, recipientName: "Simran", recipientContact: DEMO_PHONE, message: "For your next suit", status: "active", expiresAt: new Date(now + 300 * day), createdAt: new Date(now - 20 * day) },
    ])
    .onConflictDoNothing();

  // A confirmed styling call a few days out (not on a Sunday).
  let off = 3;
  while (new Date(istDate(off) + "T12:00:00+05:30").getUTCDay() === 0) off++;
  await db.insert(s.appointments).values({ userId: u.id, name: "Simran Kaur", phone: DEMO_PHONE, mode: "video", purpose: "Wedding / bridal", date: istDate(off), slot: "3:30 PM", notes: "Sister's wedding in February; need 3 outfits.", status: "confirmed" });

  // An approved review on her delivered suit.
  await db.insert(s.reviews).values({ productId: suits[0].id, userId: u.id, rating: 5, title: "Fit was perfect", body: "Ordered size M and it fit like it was made for me. The gota work is even prettier in person.", status: "approved", createdAt: new Date(now - 19 * day) });
  console.log(`[seed] demo customer added (${earned + 250} points)`);
}
