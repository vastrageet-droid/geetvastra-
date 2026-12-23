import bcrypt from "bcryptjs";
import { SIZES as STD } from "@gv/shared/sizes";
import { count } from "drizzle-orm";
import { BRIDAL, LOOKS, MUSES, PICK_SILKS, RACK, slugify, WEAVE_SILKS, type Silk } from "@gv/shared/data";
import type { DB } from "./index";
import * as s from "./schema";

export { slugify };

const CATS = [
  { slug: "salwar-suits", name: "Salwar Suits", description: "Straight, patiala and farshi salwar suits, made to your size.", sortOrder: 1 },
  { slug: "sharara-gharara", name: "Sharara & Gharara", description: "Flared sharara and gharara sets for every celebration.", sortOrder: 2 },
  { slug: "anarkalis", name: "Anarkalis", description: "Floor-length kalidar anarkalis with churidar and dupatta.", sortOrder: 3 },
  { slug: "palazzo-sets", name: "Palazzo Sets", description: "Kurta and palazzo sets, easy and elegant.", sortOrder: 4 },
  { slug: "shaadi-edit", name: "Shaadi Edit", description: "Bridal and wedding-family suits for haldi to reception.", sortOrder: 5 },
  { slug: "kurtas-coords", name: "Kurtas & Co-ords", description: "Everyday kurtas and matching co-ord sets.", sortOrder: 6 },
  { slug: "dupattas", name: "Dupattas", description: "Phulkari, bandhani and gota dupattas.", sortOrder: 7 },
  { slug: "accessories", name: "Accessories", description: "Jhumkas, maang tikkas, kadas and potlis to finish the look.", sortOrder: 8 },
];

const KIND_CAT: Record<string, string> = {
  suit: "salwar-suits",
  sharara: "sharara-gharara",
  anarkali: "anarkalis",
  palazzo: "palazzo-sets",
  kurta: "kurtas-coords",
  coord: "kurtas-coords",
  dupatta: "dupattas",
  jewellery: "accessories",
};

const PATTERN_TEXT: Record<string, string> = {
  checks: "a checked gota lattice",
  buti: "hand-embroidered buttis scattered across the body",
  stripes: "fine vertical thread-work stripes",
  plain: "a clean plain body with an embroidered yoke",
  temple: "a heavy embroidered border at the hem and sleeves",
  zari: "rich zari and dabka motifs",
};

const SIZES = [...STD];
const PIECES: Record<string, string> = {
  suit: "Kurta, Salwar, Dupatta",
  sharara: "Kurta, Sharara, Dupatta",
  anarkali: "Anarkali, Churidar, Dupatta",
  palazzo: "Kurta, Palazzo, Dupatta",
  kurta: "Kurta",
  coord: "Short kurta, Pants",
  dupatta: "Dupatta",
  jewellery: "",
};
const FABRICS = ["Chanderi silk", "Pure georgette", "Silk velvet", "Mul cotton", "Organza", "Raw silk", "Cotton silk"];
const WORK: Record<string, string> = {
  checks: "Gota patti lattice",
  buti: "Hand resham buttis",
  stripes: "Thread work",
  plain: "Dori embroidered yoke",
  temple: "Dabka zardozi border",
  zari: "Zari and dabka hand embroidery",
};

type Seed = { slug: string; name: string; line: string; price: number; mrp?: number; kind: string; cat: string; silk: Pick<Silk, "body" | "border" | "accent" | "pattern">; occasion: string; featured?: boolean };

function collect(): Seed[] {
  const out: Seed[] = [];
  const seen = new Set<string>();
  const push = (x: Seed) => {
    if (seen.has(x.slug)) return;
    seen.add(x.slug);
    out.push(x);
  };
  const silk = (x: Silk) => ({ body: x.body, border: x.border, accent: x.accent, pattern: x.pattern });
  const occ = (tag: string) => (tag === "Wedding" || tag === "Heirloom" ? "Wedding" : tag === "Evening" ? "Party" : tag);
  PICK_SILKS.forEach((x) => push({ slug: slugify(x.name), name: x.name, line: x.line, price: x.price, kind: "suit", cat: "salwar-suits", silk: silk(x), occasion: "Festive", featured: true }));
  RACK.forEach((x) => push({ slug: slugify(x.name), name: x.name, line: x.line, price: x.price, mrp: x.mrp, kind: x.kind, cat: KIND_CAT[x.kind], silk: silk(x), occasion: x.kind === "suit" || x.kind === "sharara" ? "Festive" : "Everyday" }));
  MUSES.forEach((x) => push({ slug: slugify(x.name), name: x.name, line: x.line, price: x.price, kind: x.name.includes("Gharara") ? "sharara" : "suit", cat: x.name.includes("Gharara") ? "sharara-gharara" : "salwar-suits", silk: silk(x), occasion: occ(x.tag.split(" ")[0]) }));
  BRIDAL.forEach((x) => push({ slug: slugify(x.name), name: x.name, line: x.line, price: x.price, mrp: Math.round(x.price * 1.12 / 100) * 100, kind: x.name.includes("Sharara") || x.name.includes("Sangeet") ? "sharara" : x.name.includes("Anarkali") ? "anarkali" : "suit", cat: "shaadi-edit", silk: silk(x), occasion: "Wedding", featured: true }));
  WEAVE_SILKS.forEach((x) => push({ slug: slugify(x.name), name: x.name, line: "Everyday cotton suit", price: x.price, kind: "suit", cat: "salwar-suits", silk: silk(x), occasion: "Everyday" }));
  LOOKS.forEach((l) =>
    push({ slug: slugify(l.name), name: l.name, line: "Styled look suit", price: l.pieces[0].price, kind: "suit", cat: "salwar-suits", silk: { body: l.silk.body, border: l.silk.border, accent: l.blouse, pattern: l.silk.pattern }, occasion: "Festive" }),
  );
  const gold = { body: "#D4A72C", border: "#B45309", accent: "#7F1D1D", pattern: "zari" as const };
  [
    ["Maang Tikka", "Kundan tikka with pearl drop", 2400],
    ["Jhumka Earrings", "Gold-plated jhumkas with pearls", 2900],
    ["Kada Bangles (Pair)", "Gold-plated kadas", 3500],
    ["Embroidered Potli", "Velvet potli with zardozi", 2800],
  ].forEach(([n, line, p]) => push({ slug: slugify(n as string), name: n as string, line: line as string, price: p as number, kind: "jewellery", cat: "accessories", silk: gold, occasion: "Wedding" }));
  push({ slug: "matching-dupatta", name: "Matching Dupatta", line: "Dyed to match your suit", price: 3800, kind: "dupatta", cat: "dupattas", silk: { body: "#DB2777", border: "#E9B949", accent: "#DB2777", pattern: "plain" }, occasion: "Everyday" });
  return out;
}

/** Deterministic pseudo-random so the demo data is stable. */
function rng(seed: number) {
  let x = seed;
  return () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
}

export async function seedIfEmpty(db: DB) {
  const [{ n }] = await db.select({ n: count() }).from(s.products);
  if (n > 0) return;
  console.log("[seed] empty database — seeding GeetVastra catalogue");

  const cats = await db.insert(s.categories).values(CATS).returning();
  const catId = Object.fromEntries(cats.map((c) => [c.slug, c.id]));

  const items = collect();
  const prods = await db
    .insert(s.products)
    .values(
      items.map((p, i) => ({
        slug: p.slug,
        name: p.name,
        line: p.line,
        description:
          p.kind === "jewellery"
            ? `${p.name}: ${p.line}. Handcrafted to finish a festive look. Comes in a GeetVastra keepsake box.`
            : p.kind === "dupatta"
              ? `${p.name} with ${PATTERN_TEXT[p.silk.pattern] ?? "traditional work"}. ${p.line}. About 2.5 m long. Pairs with any plain suit.`
              : `${p.name} is cut and stitched in our atelier with ${PATTERN_TEXT[p.silk.pattern] ?? "traditional embroidery"}. ${p.line}. Made to order in your size, or send us your measurements for a custom fit at no extra cost.`,
        categoryId: catId[p.cat],
        kind: p.kind,
        price: p.price,
        mrp: p.mrp ?? (i % 3 === 0 ? Math.round((p.price * 1.15) / 100) * 100 : null),
        stock: i % 9 === 4 ? 2 : i % 11 === 7 ? 0 : 4 + ((i * 7) % 15),
        colors: { body: p.silk.body, border: p.silk.border, accent: p.silk.accent },
        pattern: p.silk.pattern,
        fabric: p.kind === "jewellery" ? "Gold-plated brass" : p.cat === "shaadi-edit" ? "Silk velvet" : FABRICS[i % FABRICS.length],
        occasion: p.occasion,
        tags: [p.silk.pattern, p.occasion.toLowerCase()],
        featured: !!p.featured,
        sizes: p.kind === "jewellery" || p.kind === "dupatta" ? [] : SIZES,
        customSize: p.kind !== "jewellery" && p.kind !== "dupatta",
        // Every 4th suit is ready to ship (express); the rest are stitched after the order.
        madeToOrder: p.kind !== "jewellery" && p.kind !== "dupatta" && i % 4 !== 1,
        dispatchDays: p.cat === "shaadi-edit" ? 15 : p.kind === "jewellery" || p.kind === "dupatta" || i % 4 === 1 ? 2 : 7 + (i % 4),
        pieces: PIECES[p.kind] ?? "",
        work: p.kind === "jewellery" ? "" : WORK[p.silk.pattern] ?? "",
        care: p.kind === "jewellery" ? "Keep away from perfume and water" : "Dry clean only",
        modelInfo: p.kind === "jewellery" || p.kind === "dupatta" ? "" : "Model is 5'6\" and wears size S",
      })),
    )
    .returning();

  await db.insert(s.settings).values([
    { key: "store", value: { name: "GeetVastra", email: "hello@geetvastra.example", phone: "+91 00000 00000" } },
    { key: "shipping", value: { fee: 199, freeAbove: 10000, codEnabled: true, codFee: 0 } },
    { key: "tax", value: { percent: 0, inclusive: true } },
  ]);

  await db.insert(s.coupons).values([
    { code: "WELCOME10", type: "percent", value: 10, minOrder: 5000, maxDiscount: 3000 },
    { code: "SUIT500", type: "flat", value: 500, minOrder: 15000 },
  ]);

  // Admin account from .env.local
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (adminEmail && adminPassword) {
    await db.insert(s.users).values({
      name: "Store Admin",
      email: adminEmail.toLowerCase(),
      passwordHash: await bcrypt.hash(adminPassword, 10),
      role: "admin",
      permissions: [],
    });
  } else {
    console.warn("[seed] ADMIN_EMAIL / ADMIN_PASSWORD not set — no admin user created");
  }

  if (process.env.SEED_DEMO === "false") return;

  // ---- demo customers, orders, reviews and traffic so analytics has something to show
  const r = rng(42);
  const first = ["Ananya", "Simran", "Kavya", "Harleen", "Gurleen", "Priya", "Navneet", "Jasleen", "Sonam", "Ishita", "Manpreet", "Aishwarya", "Ritika", "Pooja", "Mehak"];
  const cities = [
    ["Ludhiana", "Punjab", "141001"],
    ["New Delhi", "Delhi", "110048"],
    ["Chandigarh", "Chandigarh", "160017"],
    ["Mumbai", "Maharashtra", "400050"],
    ["Jaipur", "Rajasthan", "302001"],
    ["Amritsar", "Punjab", "143001"],
    ["Bengaluru", "Karnataka", "560034"],
  ];
  const demoHash = await bcrypt.hash(crypto.randomUUID(), 4);
  const customers = await db
    .insert(s.users)
    .values(first.map((f, i) => ({ name: `${f} ${["R", "S", "K", "M", "V"][i % 5]}.`, email: `${f.toLowerCase()}${i}@demo.geetvastra.example`, passwordHash: demoHash, phone: null })))
    .returning();

  const active = prods.filter((p) => p.kind !== "jewellery" || r() > 0.5);
  const statuses: s.OrderStatus[] = ["delivered", "delivered", "delivered", "shipped", "confirmed", "packed", "pending", "cancelled", "delivered", "returned"];
  const now = Date.now();
  const DAY = 86400000;
  for (let i = 0; i < 70; i++) {
    const c = customers[Math.floor(r() * customers.length)];
    const city = cities[Math.floor(r() * cities.length)];
    const nItems = 1 + Math.floor(r() * 3);
    const lines = Array.from({ length: nItems }, () => {
      const p = active[Math.floor(r() * active.length)];
      return { p, qty: r() > 0.85 ? 2 : 1 };
    });
    const subtotal = lines.reduce((a, l) => a + l.p.price * l.qty, 0);
    const discount = r() > 0.75 ? Math.min(3000, Math.round(subtotal * 0.1)) : 0;
    const shipping = subtotal >= 10000 ? 0 : 199;
    const created = new Date(now - Math.floor(Math.pow(r(), 1.4) * 60 * DAY) - Math.floor(r() * DAY));
    const status = statuses[Math.floor(r() * statuses.length)];
    const online = r() > 0.35;
    const [o] = await db
      .insert(s.orders)
      .values({
        number: `GV-${10001 + i}`,
        userId: c.id,
        email: c.email ?? "",
        address: { name: c.name, phone: "9" + String(100000000 + Math.floor(r() * 899999999)), line1: `${1 + Math.floor(r() * 90)}, Model Town`, city: city[0], state: city[1], pincode: city[2] },
        subtotal,
        discount,
        shipping,
        tax: 0,
        total: subtotal - discount + shipping,
        couponCode: discount ? "WELCOME10" : null,
        paymentMethod: online ? "online" : "cod",
        paymentStatus: status === "cancelled" ? "failed" : status === "returned" ? "refunded" : online || status === "delivered" ? "paid" : "pending",
        status,
        tracking: ["shipped", "delivered", "returned"].includes(status) ? `DTDC${Math.floor(r() * 1e9)}` : null,
        createdAt: created,
        updatedAt: created,
      })
      .returning();
    await db.insert(s.orderItems).values(lines.map((l) => ({ orderId: o.id, productId: l.p.id, name: l.p.name, variant: l.p.sizes.length ? "Size " + l.p.sizes[Math.floor(r() * 5)] : null, price: l.p.price, qty: l.qty, color: l.p.colors.body })));
    await db.insert(s.orderEvents).values([
      { orderId: o.id, status: "pending", note: "Order placed", createdAt: created },
      ...(status !== "pending" ? [{ orderId: o.id, status, note: null, createdAt: new Date(created.getTime() + DAY) }] : []),
    ]);
  }

  const reviewText = [
    ["Perfect fit", "Ordered in M and it fits like it was made for me. The gota work is even richer in person."],
    ["Custom size was spot on", "Sent my measurements and the kurta length and sleeves are exactly right."],
    ["Worth every rupee", "Fabric is soft, the dupatta is gorgeous and it arrived in 9 days."],
    ["Lovely colour", "Slightly lighter than the photo but still beautiful."],
    ["Wore it to my cousin's wedding", "So many compliments. The embroidery is neat and the finishing is premium."],
  ];
  const revs = [];
  for (let i = 0; i < 40; i++) {
    const p = prods[Math.floor(r() * prods.length)];
    const t = reviewText[Math.floor(r() * reviewText.length)];
    revs.push({ productId: p.id, userId: customers[Math.floor(r() * customers.length)].id, rating: r() > 0.25 ? 5 : 4, title: t[0], body: t[1], status: (i % 8 === 0 ? "pending" : "approved") as "pending" | "approved", createdAt: new Date(now - Math.floor(r() * 50 * DAY)) });
  }
  await db.insert(s.reviews).values(revs);

  const evs = [];
  const paths = ["/", "/shop", "/category/salwar-suits", "/category/shaadi-edit", "/wishlist", "/cart"];
  for (let i = 0; i < 2400; i++) {
    const created = new Date(now - Math.floor(Math.pow(r(), 1.3) * 60 * DAY));
    const sid = "demo-" + Math.floor(r() * 800);
    const pick = r();
    if (pick < 0.45) evs.push({ type: "page_view", path: paths[Math.floor(r() * paths.length)], sessionId: sid, createdAt: created });
    else if (pick < 0.85) {
      const p = prods[Math.floor(r() * prods.length)];
      evs.push({ type: "product_view", path: `/product/${p.slug}`, productId: p.id, sessionId: sid, createdAt: created });
    } else if (pick < 0.95) {
      const p = prods[Math.floor(r() * prods.length)];
      evs.push({ type: "add_to_cart", productId: p.id, sessionId: sid, createdAt: created });
    } else evs.push({ type: "search", sessionId: sid, meta: { q: ["sharara", "red suit", "wedding", "gota", "anarkali"][Math.floor(r() * 5)] }, createdAt: created });
  }
  for (let i = 0; i < evs.length; i += 400) await db.insert(s.events).values(evs.slice(i, i + 400));

  await db.insert(s.messages).values([
        { name: "Ritu", email: "ritu@demo.geetvastra.example", subject: "Custom sleeves", body: "Can I get full sleeves instead of 3/4 on the Rani Pink Patiala suit? I need it in 2 weeks." },
    { name: "Arjun", email: "arjun@demo.geetvastra.example", subject: "Bridesmaid suits", body: "Looking for 8 matching sharara sets for bridesmaids in February. Can you share a quote?" },
  ]);
  console.log(`[seed] done: ${prods.length} products, ${customers.length} demo customers, 70 orders`);
}
