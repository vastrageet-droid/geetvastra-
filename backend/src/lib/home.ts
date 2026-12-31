import { and, asc, desc, eq, gte, inArray, notInArray, sql } from "drizzle-orm";
import { cache } from "~/http/next";
import { BRIDAL, MUSES, PICK_SILKS, RACK, slugify } from "@gv/shared/data";
import { getDb, schema as s } from "@gv/db";
import { syncSales } from "./sales";
import { HomeSchema, SECTION_KEYS, type HCard, type HLink, type HomeConfig, type HomeData, type HQuote } from "@gv/shared/home-types";
import { listStores } from "./stores";

const h = (pre: string, sub = "") => ({ eyebrow: "", pre, word: "", sub });
const picks = (list: { id: string; name: string }[]) => list.map((x) => ({ key: x.id, slug: slugify(x.name), image: "" }));

/** The original homepage, used until an admin saves their own version (and to fill any missing block). */
export const DEFAULT_HOME: HomeConfig = {
  layout: SECTION_KEYS.map((key) => ({ key, enabled: true })),
  hero: {
    title: "Hand-embroidered suits, stitched to your size",
    sub: "Pick a size or send your measurements. Custom fitting is free.",
    cta1Label: "Shop suits",
    cta1Href: "/shop",
    cta2Label: "Book a video call",
    cta2Href: "/appointments",
    image: "",
  },
  styles: h("Shop by style"),
  pick: { ...h("Signature suits"), items: picks(PICK_SILKS) },
  rack: { ...h("The colour rail", "Pull a suit forward to see its colour and work."), items: picks(RACK) },
  lookbook: {
    ...h("Ivory mul, maroon dupatta", "The yoke and dupatta border are embroidered by hand, then the kurta is cut to your measurements."),
    items: [
      { key: "lb1", image: "/images/home/portrait.webp", title: "The full set", caption: "Mul cotton kurta and salwar with an organza dupatta", slug: "ivory-mul-suit" },
      { key: "lb2", image: "/images/home/walk.webp", title: "From the back", caption: "A straight kurta that falls clear of the hip", slug: "" },
      { key: "lb3", image: "/images/home/detail.webp", title: "The border", caption: "Vine embroidery along all four sides", slug: "" },
    ],
  },
  muses: { ...h("New in"), items: picks(MUSES) },
  occasions: h("Dress for the occasion"),
  bridal: { ...h("The Shaadi edit", "Haldi to reception, for the bride and everyone around her."), cta: "See the full edit", items: picks(BRIDAL) },
  spotlight: {
    ...h("How made to measure works"),
    items: [
      { key: "s1", title: "Choose a suit", text: "Every made-to-order design comes in XS to 3XL and in a custom fit at the same price." },
      { key: "s2", title: "Send your measurements", text: "Bust, waist and hip are enough. Ask for longer sleeves or a different neckline and we note it on the order." },
      { key: "s3", title: "We stitch and ship", text: "Your suit is cut after you order. The dispatch date is on every product page." },
    ],
  },
  testimonials: { ...h("What customers say", "From verified orders."), fromReviews: true, items: [] },
  press: { ...h("In the press"), items: [] },
  celebs: { ...h("Celebrity closet"), items: [] },
  brides: { ...h("GeetVastra brides"), items: [] },
  visit: { ...h("Come in for a fitting", "Try the fabrics, get measured by our masters, or do it all over a free video call."), image: "/images/home/showroom.webp" },
  announcement: { enabled: true, text: "Free shipping above ₹10,000 | Custom fitting at no extra cost | Stitched to your size, XS to 3XL | Free video call with a stylist", href: "/shop", bg: "#5A1A2B" },
  nav: {
    links: [
      { href: "/shop?sort=new", label: "New in" },
      { href: "/category/shaadi-edit", label: "Shaadi edit" },
      { href: "/shop?ready=1", label: "Ready to ship" },
      { href: "/journal", label: "Journal" },
    ],
  },
  seo: { title: "GeetVastra — Salwar suits made to your size", description: "Couture salwar suits, sharara sets and anarkalis, stitched to order in your size with free custom fitting. Shop online across India." },
  footer: {
    line1: "Salwar suits, stitched to your size.",
    line2: "",
    highlight: "",
    brand: "GeetVastra",
    columns: [
      { heading: "Shop", links: [["Salwar suits", "/category/salwar-suits"], ["Sharara & gharara", "/category/sharara-gharara"], ["Anarkalis", "/category/anarkalis"], ["Shaadi edit", "/category/shaadi-edit"], ["Ready to ship", "/shop?ready=1"], ["Dupattas", "/category/dupattas"]] },
      { heading: "Explore", links: [["Our story", "/about"], ["Journal & lookbooks", "/journal"], ["Book an appointment", "/appointments"], ["Our stores", "/stores"], ["Gift cards", "/gift-cards"], ["Wishlist", "/wishlist"]] },
      { heading: "Support", links: [["Contact us", "/contact"], ["Track your order", "/account/orders"], ["Size guide", "/policies/size-guide"], ["FAQs", "/policies/faq"], ["Shipping & returns", "/policies/shipping"]] },
      { heading: "Legal", links: [["Terms", "/policies/terms"], ["Privacy policy", "/policies/privacy"], ["Returns policy", "/policies/returns"]] },
    ].map((c) => ({ heading: c.heading, links: c.links.map(([label, href]) => ({ label, href })) })),
    newsletter: { enabled: true, title: "New suits by email", text: "New collections and early access to sales." },
    social: [],
    copyright: "© {year} GeetVastra. All rights reserved. Handcrafted in India.",
  },
};

/** Stored config merged block-by-block over the defaults; an invalid stored block falls back to its default. */
export const getHomeConfig = cache(async (): Promise<HomeConfig> => {
  const db = await getDb();
  const row = await db.query.settings.findFirst({ where: eq(s.settings.key, "home") });
  const stored = (row?.value ?? {}) as Partial<Record<keyof HomeConfig, unknown>>;
  if (Array.isArray(stored.layout)) stored.layout = (stored.layout as { key: string }[]).filter((x) => (SECTION_KEYS as readonly string[]).includes(x?.key));
  const out = { ...DEFAULT_HOME } as Record<string, unknown>;
  for (const k of Object.keys(DEFAULT_HOME) as (keyof HomeConfig)[]) {
    if (stored[k] === undefined) continue;
    const r = HomeSchema.shape[k].safeParse(stored[k]);
    if (r.success) out[k] = r.data;
  }
  // Sections added after a layout was saved: slot them in where they belong in the default order.
  const layout = [...(out.layout as HomeConfig["layout"])];
  for (const key of SECTION_KEYS) {
    if (layout.some((x) => x.key === key)) continue;
    const before = SECTION_KEYS.slice(SECTION_KEYS.indexOf(key) + 1).find((k) => layout.some((x) => x.key === k));
    const at = before ? layout.findIndex((x) => x.key === before) : layout.length;
    layout.splice(at, 0, { key, enabled: true });
  }
  out.layout = layout;
  return out as HomeConfig;
});

type Prod = typeof s.products.$inferSelect;

const toCard = (p: Prod, key = p.slug, image = ""): HCard => ({
  key,
  id: p.id,
  slug: p.slug,
  name: p.name,
  line: p.line,
  kind: p.kind,
  pattern: p.pattern,
  colors: p.colors,
  images: image ? [image, ...p.images] : p.images,
  price: p.price,
  mrp: p.mrp,
  stock: p.stock,
  occasion: p.occasion,
  sizes: p.sizes,
  madeToOrder: p.madeToOrder,
  rating: 0,
  reviewCount: 0,
});

/** Everything the homepage renders, resolved against live products (drafts and deleted products are skipped). */
export const getHomeData = cache(async (): Promise<HomeData> => {
  await syncSales();
  const c = await getHomeConfig();
  const slugs = new Set<string>();
  for (const b of [c.pick, c.rack, c.muses, c.bridal, c.celebs, c.brides, c.lookbook]) b.items.forEach((i) => i.slug && slugs.add(i.slug));
  const db = await getDb();
  const p = s.products;
  const live = eq(p.status, "active");
  const [rows, cats, byCat, byOccasion, stores, reviews] = await Promise.all([
    slugs.size ? db.select().from(p).where(and(inArray(p.slug, [...slugs]), live)) : [],
    db.select().from(s.categories).where(eq(s.categories.active, true)).orderBy(asc(s.categories.sortOrder)),
    // one product to stand for each category and each occasion: a featured one first
    db.selectDistinctOn([p.categoryId]).from(p).where(live).orderBy(p.categoryId, desc(p.featured), asc(p.id)),
    db.selectDistinctOn([p.occasion]).from(p).where(and(live, notInArray(p.kind, ["jewellery", "dupatta"]))).orderBy(p.occasion, desc(p.featured), desc(p.id)),
    listStores(),
    quotes(c.testimonials),
  ]);
  const P = new Map(rows.map((x) => [x.slug, x]));
  const cards = (list: { key: string; slug: string; image: string }[]) =>
    list.flatMap((i) => {
      const x = P.get(i.slug);
      return x ? [toCard(x, i.key || i.slug, i.image)] : [];
    });
  const linked = <T extends { slug: string }>(list: T[]) => list.map((i) => ({ ...i, product: link(P.get(i.slug)) }));

  return {
    order: c.layout.filter((x) => x.enabled).map((x) => x.key),
    hero: c.hero,
    styles: {
      ...c.styles,
      items: cats.flatMap((k) => {
        const x = byCat.find((r) => r.categoryId === k.id);
        return x ? [{ slug: k.slug, name: k.name, product: toCard(x, k.slug, k.image ?? "") }] : [];
      }),
    },
    pick: { ...c.pick, items: cards(c.pick.items) },
    rack: { ...c.rack, items: cards(c.rack.items) },
    lookbook: { ...c.lookbook, items: linked(c.lookbook.items) },
    muses: { ...c.muses, items: cards(c.muses.items) },
    occasions: { ...c.occasions, items: byOccasion.filter((x) => x.occasion).map((x) => ({ name: x.occasion, product: toCard(x) })) },
    bridal: { ...c.bridal, items: cards(c.bridal.items) },
    spotlight: c.spotlight,
    testimonials: { ...c.testimonials, items: reviews },
    press: c.press,
    celebs: { ...c.celebs, items: linked(c.celebs.items) },
    brides: { ...c.brides, items: linked(c.brides.items) },
    visit: { ...c.visit, stores: stores.map(({ id, name, address, city, phone, hours, mapUrl }) => ({ id, name, address, city, phone, hours, mapUrl })) },
    footer: c.footer,
  };
});

const link = (p?: Prod): HLink | undefined => (p ? { slug: p.slug, name: p.name, price: p.price } : undefined);

/** Hand-picked quotes first, then the best recent approved reviews (4–5 stars with a few words). */
async function quotes(t: HomeConfig["testimonials"]): Promise<HQuote[]> {
  const out: HQuote[] = t.items.map((i) => ({ key: i.key, name: i.name, city: i.city, quote: i.quote, rating: i.rating, image: i.image }));
  if (!t.fromReviews || out.length >= 9) return out;
  const db = await getDb();
  const rows = await db
    .select({ id: s.reviews.id, rating: s.reviews.rating, title: s.reviews.title, body: s.reviews.body, user: s.users.name, slug: s.products.slug, pname: s.products.name, price: s.products.price })
    .from(s.reviews)
    .innerJoin(s.users, eq(s.users.id, s.reviews.userId))
    .innerJoin(s.products, eq(s.products.id, s.reviews.productId))
    .where(and(eq(s.reviews.status, "approved"), gte(s.reviews.rating, 4), sql`length(${s.reviews.body}) >= 40`, eq(s.products.status, "active")))
    .orderBy(desc(s.reviews.rating), desc(s.reviews.createdAt))
    .limit(60);
  // First name and initial only.
  const short = (n: string) => {
    const [a, b] = n.replace(/\(.*\)/, "").trim().split(/\s+/);
    return b ? `${a} ${b[0]}.` : a || "Customer";
  };
  return [
    ...out,
    ...rows
      .filter((r, i) => rows.findIndex((x) => x.body.trim().toLowerCase() === r.body.trim().toLowerCase()) === i)
      .slice(0, 9 - out.length)
      .map((r) => ({ key: "r" + r.id, name: short(r.user), city: "", quote: r.body, rating: r.rating, image: "", product: { slug: r.slug, name: r.pname, price: r.price } })),
  ];
}
