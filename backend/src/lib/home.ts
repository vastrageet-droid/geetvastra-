import { and, asc, desc, eq, gte, inArray, ne, notInArray, sql } from "drizzle-orm";
import { cache } from "~/http/next";
import { BRIDAL, PICK_SILKS, RACK, slugify } from "@gv/shared/data";
import { getDb, schema as s } from "@gv/db";
import { syncSales } from "./sales";
import { HomeSchema, ROW_KEYS, SECTION_KEYS, type HCard, type HLink, type HomeConfig, type HomeData, type HQuote, type RowKey } from "@gv/shared/home-types";
import { OCCASION_PHOTOS, STYLE_PHOTOS } from "@gv/shared/photos";
import { COLOURS, colourOf } from "@gv/shared/colours";
import { listProducts, type Filters } from "./store";
import { listStores } from "./stores";

const h = (pre: string, sub = "", moreLabel = "View all products", moreHref = "/shop") => ({ eyebrow: "", pre, word: "", sub, moreLabel, moreHref });
/** A product row that fills itself from its link. */
const row = (pre: string, moreHref: string, sub = "", moreLabel = "View all products") => ({ ...h(pre, sub, moreLabel, moreHref), items: [] });
const picks = (list: { id: string; name: string }[]) => list.map((x) => ({ key: x.id, slug: slugify(x.name), image: "" }));

const L = (list: [string, string][]) => list.map(([label, href]) => ({ label, href }));

/** The original homepage, used until an admin saves their own version (and to fill any missing block). */
export const DEFAULT_HOME: HomeConfig = {
  layout: SECTION_KEYS.map((key) => ({ key, enabled: !["rack", "extra1", "extra2"].includes(key) })),
  hero: {
    slides: [
      { key: "h1", image: "/images/people/hero-red.webp", mobile: "/images/people/hero-red-m.webp", title: "Hand-embroidered suits, stitched to your size", sub: "Pick a size or send your measurements. Custom fitting is free.", ctaLabel: "Shop suits", ctaHref: "/shop" },
      { key: "h2", image: "/images/people/hero-blush.webp", mobile: "/images/people/hero-blush-m.webp", title: "The Shaadi edit", sub: "Haldi to reception, for the bride and everyone around her.", ctaLabel: "See the edit", ctaHref: "/category/shaadi-edit" },
      { key: "h3", image: "/images/people/hero-door.webp", mobile: "/images/people/hero-door-m.webp", title: "Long lines, one colour", sub: "Floor-length anarkalis, cut to your height.", ctaLabel: "Shop anarkalis", ctaHref: "/category/anarkalis" },
      { key: "h4", image: "/images/people/hero-garden.webp", mobile: "/images/people/hero-garden-m.webp", title: "Dressed for the evening", sub: "Not sure what suits you? Ask a stylist on a free video call.", ctaLabel: "Book a video call", ctaHref: "/appointments" },
    ],
  },
  styles: h("Shop by style"),
  best: row("Most loved this season", "/shop?sort=popular"),
  arrivals: row("New arrivals", "/shop?sort=new"),
  shararas: row("Shararas and ghararas", "/category/sharara-gharara"),
  festive: row("The festive edit", "/shop?occasion=Festive", "Gota, resham and mirror work for Lohri, Diwali and every day worth dressing up for."),
  velvet: row("The velvet edit", "/shop?fabric=Silk+velvet", "Silk velvet with zardozi and dabka, for winter evenings."),
  everyday: row("Everyday cottons", "/shop?fabric=Mul+cotton", "Soft mul suits you can wear from morning to night."),
  extra1: row("More to love", "/shop?ready=1"),
  extra2: row("Under ₹10,000", "/shop?max=10000"),
  banner: { ...h("Made for the evening", "Deep colours and hand embroidery, cut to your height.", "Shop anarkalis", "/category/anarkalis"), image: "/images/people/w-evening.webp", mobile: "" },
  colours: h("Shop by colour"),
  services: {
    ...h("Here to help you choose", "", "Book an appointment", "/appointments"),
    items: [
      { key: "v1", title: "Video call with a stylist", text: "See fabrics and colours live from home. The call is free.", image: "/images/people/w-blue.webp", href: "/appointments" },
      { key: "v2", title: "Custom fitting", text: "Send your measurements and we cut the suit to them, at the same price.", image: "/images/people/tile-kurta.webp", href: "/policies/size-guide" },
      { key: "v3", title: "Gift cards", text: "Let her pick her own colour and size.", image: "/images/people/w-friends.webp", href: "/gift-cards" },
      { key: "v4", title: "Our stores", text: "Try the fabrics and get measured in person.", image: "/images/people/w-jewel.webp", href: "/stores" },
    ],
  },
  journal: h("From the journal", "", "Read the journal", "/journal"),
  pick: { ...h("Signature suits"), items: picks(PICK_SILKS) },
  models: {
    ...h("Wear your colour", "Five ways to pair a kurta with its dupatta."),
    items: [
      { key: "m1", image: "/images/people/w-mustard.webp", title: "Bandhani and white", caption: "A plain white kurta lets a tie-dyed dupatta do the talking", slug: "" },
      { key: "m2", image: "/images/people/w-orange.webp", title: "Phulkari orange", caption: "Thread work and mirrors on a full Patiala set", slug: "" },
      { key: "m3", image: "/images/people/w-green.webp", title: "Green with yellow", caption: "Two strong colours and a tasselled dupatta over the head", slug: "" },
      { key: "m4", image: "/images/people/w-yellow.webp", title: "Soft lemon", caption: "Cutwork kurta with an embroidered floral dupatta", slug: "" },
      { key: "m5", image: "/images/people/w-tan.webp", title: "Marigold anarkali", caption: "Flared from the yoke, with a magenta dupatta", slug: "" },
    ],
  },
  rack: { ...h("The colour rail", "Pull a suit forward to see its colour and work."), items: picks(RACK) },
  fabrics: {
    ...h("Feel the fabric", "", "View all products", "/shop"),
    items: [
      { key: "f1", name: "Silk velvet", text: "Heavy, soft and warm. Zardozi sits deep in the pile, so it suits winter evenings.", slug: "wine-velvet-suit", image: "", href: "/shop?fabric=Silk+velvet" },
      { key: "f2", name: "Raw silk", text: "A crisp weave with a slight grain. It holds a straight cut all day.", slug: "magenta-dori-suit", image: "", href: "/shop?fabric=Raw+silk" },
      { key: "f3", name: "Chanderi", text: "Light and a little sheer, with a soft shine. Easy to wear for daytime functions.", slug: "genda-phool-suit", image: "", href: "/shop?fabric=Chanderi+silk" },
      { key: "f4", name: "Organza", text: "Clear and airy. It stands away from the body and keeps its shape.", slug: "pista-sharara-set", image: "", href: "/shop?fabric=Organza" },
      { key: "f5", name: "Georgette", text: "Falls close and moves with you. The one to dance in.", slug: "satrangi-sharara-set", image: "", href: "/shop?fabric=Pure+georgette" },
      { key: "f6", name: "Mul cotton", text: "Thin, breathable cotton that gets softer with every wash.", slug: "sawan-grey-suit", image: "", href: "/shop?fabric=Mul+cotton" },
    ],
  },
  occasions: { ...h("Dress for the occasion"), photos: Object.entries(OCCASION_PHOTOS).map(([occasion, image], i) => ({ key: "o" + i, occasion, image })) },
  bridal: { ...h("The Shaadi edit", "Haldi to reception, for the bride and everyone around her.", "View the full Shaadi edit", "/category/shaadi-edit"), items: picks(BRIDAL) },
  details: {
    ...h("Know your embroidery", "Pick a detail to see how the work is done."),
    image: "/images/people/close.webp",
    slug: "",
    points: [
      { key: "d1", x: 66, y: 33, title: "Dori", text: "A twisted metallic cord, laid along the drawing and stitched down from above. It gives the paisley its raised outline." },
      { key: "d2", x: 52, y: 75, title: "Sitara", text: "Tiny sequins fixed one at a time inside the cord. They catch the light when you move." },
      { key: "d3", x: 86, y: 60, title: "Net", text: "A sheer ground with the motif worked into the mesh, so what you wear under it shows through." },
      { key: "d4", x: 73, y: 52, title: "Piping", text: "A fine gold edge that closes the border and helps the dupatta hold its fall." },
    ],
  },
  spotlight: {
    ...h("How made to measure works"),
    image: "/images/people/stones.webp",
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
  visit: { ...h("Come in for a fitting", "Try the fabrics, get measured by our masters, or do it all over a free video call.", "", ""), image: "/images/people/w-laugh.webp" },
  announcement: { enabled: true, text: "Free shipping above ₹10,000 | Custom fitting at no extra cost | Stitched to your size, XS to 3XL | Free video call with a stylist", href: "/shop", bg: "#5A1A2B" },
  nav: {
    links: [
      { href: "/shop?sort=new", label: "New in" },
      { href: "/shop?fabric=Silk+velvet", label: "Velvets" },
      { href: "/shop?sort=popular", label: "Best sellers" },
      { href: "/shop?ready=1", label: "Ready to ship" },
    ],
    menus: [
      {
        key: "shop",
        label: "Shop",
        image: "/images/people/tile-anarkali.webp",
        imageLabel: "See the anarkalis",
        imageHref: "/category/anarkalis",
        groups: [
          { key: "g1", title: "Shop by style", auto: true, links: L([["Farshi salwar", "/shop?q=farshi"], ["Patiala suits", "/shop?q=patiala"], ["All products", "/shop"]]) },
          { key: "g2", title: "Shop by craft", auto: false, links: L([["Gota patti", "/shop?q=gota"], ["Dabka and zardozi", "/shop?q=zardozi"], ["Dori embroidery", "/shop?q=dori"], ["Kashmiri tilla", "/shop?q=tilla"], ["Chikankari", "/shop?q=chikan"], ["Phulkari", "/shop?q=phulkari"], ["Bandhani", "/shop?q=bandhani"], ["Mirror work", "/shop?q=mirror"], ["Resham", "/shop?q=resham"]]) },
          { key: "g3", title: "Shop by fabric", auto: false, links: ["Silk velvet", "Raw silk", "Chanderi silk", "Organza", "Pure georgette", "Cotton silk", "Mul cotton"].map((f) => ({ label: f, href: `/shop?fabric=${f.replace(" ", "+")}` })) },
          { key: "g4", title: "Shop by colour", auto: false, links: COLOURS.map((c) => ({ label: c.label, href: `/shop?colour=${c.key}` })) },
          { key: "g5", title: "Shop by occasion", auto: false, links: L([["Lohri suits", "/shop?q=lohri"], ["Festive wear", "/shop?occasion=Festive"], ["Party wear", "/shop?occasion=Party"], ["Bridal wear", "/shop?occasion=Wedding"], ["Everyday wear", "/shop?occasion=Everyday"], ["On sale", "/sale"]]) },
        ],
      },
      {
        key: "shaadi",
        label: "Shaadi season",
        image: "/images/people/tile-shaadi.webp",
        imageLabel: "See the Shaadi edit",
        imageHref: "/category/shaadi-edit",
        groups: [
          { key: "g1", title: "Shop for", auto: false, links: L([["The bride", "/category/shaadi-edit"], ["Bridal lehengas", "/category/lehengas"], ["Trousseau", "/shop?occasion=Festive&min=10000"], ["Sikh bride", "/shop?q=anand+karaj"], ["Bridesmaids", "/category/sharara-gharara"], ["Mother of the bride", "/shop?fabric=Silk+velvet"], ["Bridal family", "/category/anarkalis"], ["Wedding guests", "/shop?occasion=Festive"], ["Destination wedding", "/shop?fabric=Pure+georgette"]]) },
          { key: "g2", title: "Shop by event", auto: false, links: L([["Roka and engagement", "/shop?q=roka"], ["Pooja", "/shop?fabric=Chanderi+silk"], ["Haldi", "/shop?q=haldi"], ["Mehendi", "/shop?q=mehendi"], ["Sangeet", "/shop?q=sangeet"], ["Wedding", "/shop?occasion=Wedding"], ["Reception", "/shop?q=reception"]]) },
          { key: "g3", title: "Shop by colour", auto: false, links: COLOURS.filter((c) => ["red", "pink", "yellow", "blue", "ivory"].includes(c.key)).map((c) => ({ label: c.label, href: `/shop?colour=${c.key}` })) },
          { key: "g4", title: "Shop by budget", auto: false, links: L([["Under ₹10,000", "/shop?max=10000"], ["₹10,000 to ₹20,000", "/shop?min=10000&max=20000"], ["₹20,000 to ₹40,000", "/shop?min=20000&max=40000"], ["Above ₹40,000", "/shop?min=40000"]]) },
        ],
      },
      {
        key: "discover",
        label: "Discover",
        image: "/images/people/w-laugh.webp",
        imageLabel: "Book a free video call",
        imageHref: "/appointments",
        groups: [
          { key: "g1", title: "GeetVastra", auto: false, links: L([["Our story", "/about"], ["Top rated", "/shop?sort=rating"], ["Journal and lookbooks", "/journal"], ["Visit our stores", "/stores"], ["Gift cards", "/gift-cards"]]) },
          { key: "g2", title: "Services", auto: false, links: L([["Virtual appointments", "/appointments"], ["Size guide", "/policies/size-guide"], ["Contact us", "/contact"]]) },
          { key: "g3", title: "Help", auto: false, links: L([["Track my order", "/account/orders"], ["Shipping", "/policies/shipping"], ["Returns and exchanges", "/policies/returns"], ["FAQs", "/policies/faq"]]) },
        ],
      },
    ],
  },
  popup: {
    enabled: true,
    image: "/images/people/tile-sharara.webp",
    title: "See new suits first",
    text: "Leave your mobile number and we will tell you when a new collection opens or a sale begins. A few messages a month, no more.",
    signup: true,
    ctaLabel: "Shop new arrivals",
    ctaHref: "/shop?sort=new",
    delay: 6,
    days: 14,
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
    newsletter: { enabled: true, title: "Hear about new suits first", text: "New collections and early access to sales." },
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
    // a block saved before a field existed keeps working: the default fills the gap
    const v = Array.isArray(stored[k]) ? stored[k] : { ...DEFAULT_HOME[k], ...(stored[k] as object) };
    const r = HomeSchema.shape[k].safeParse(v);
    if (r.success) out[k] = r.data;
  }
  // Sections added after a layout was saved: slot them in where they belong in the default order.
  const layout = [...(out.layout as HomeConfig["layout"])];
  for (const key of SECTION_KEYS) {
    if (layout.some((x) => x.key === key)) continue;
    const before = SECTION_KEYS.slice(SECTION_KEYS.indexOf(key) + 1).find((k) => layout.some((x) => x.key === k));
    const at = before ? layout.findIndex((x) => x.key === before) : layout.length;
    layout.splice(at, 0, { key, enabled: DEFAULT_HOME.layout.find((x) => x.key === key)!.enabled });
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
  for (const b of [c.pick, c.rack, ...ROW_KEYS.map((k) => c[k]), c.bridal, c.celebs, c.brides, c.fabrics, c.models]) b.items.forEach((i) => i.slug && slugs.add(i.slug));
  if (c.details.slug) slugs.add(c.details.slug);
  const db = await getDb();
  const p = s.products;
  const live = eq(p.status, "active");
  const on = new Set(c.layout.filter((x) => x.enabled).map((x) => x.key));
  const [rows, cats, byCat, byOccasion, stores, reviews, posts, palette, auto] = await Promise.all([
    slugs.size ? db.select().from(p).where(and(inArray(p.slug, [...slugs]), live)) : [],
    db.select().from(s.categories).where(eq(s.categories.active, true)).orderBy(asc(s.categories.sortOrder)),
    // one product to stand for each category and each occasion: a featured one first
    db.selectDistinctOn([p.categoryId]).from(p).where(live).orderBy(p.categoryId, desc(p.featured), asc(p.id)),
    db.selectDistinctOn([p.occasion]).from(p).where(and(live, notInArray(p.kind, ["jewellery", "dupatta"]))).orderBy(p.occasion, desc(p.featured), desc(p.id)),
    listStores(),
    quotes(c.testimonials),
    on.has("journal") ? db.select({ slug: s.posts.slug, type: s.posts.type, title: s.posts.title, excerpt: s.posts.excerpt, cover: s.posts.cover }).from(s.posts).where(eq(s.posts.status, "published")).orderBy(desc(s.posts.publishedAt)).limit(3) : [],
    on.has("colours") ? db.select().from(p).where(and(live, ne(p.kind, "jewellery"))).orderBy(desc(p.featured), asc(p.id)) : [],
    // rows without hand-picked products show what their own link shows
    Promise.all(ROW_KEYS.map(async (k) => (on.has(k) && !c[k].items.length ? (await listProducts(filtersOf(c[k].moreHref))).items.map((x) => ({ ...toCard(x), rating: x.rating, reviewCount: x.reviewCount })) : []))),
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
        return x ? [{ slug: k.slug, name: k.name, image: k.image || STYLE_PHOTOS[k.slug] || "", product: toCard(x, k.slug) }] : [];
      }),
    },
    pick: { ...c.pick, items: cards(c.pick.items) },
    models: { ...c.models, items: linked(c.models.items) },
    rack: { ...c.rack, items: cards(c.rack.items) },
    fabrics: {
      ...c.fabrics,
      items: c.fabrics.items.flatMap((i) => {
        const x = P.get(i.slug);
        return x ? [{ key: i.key, name: i.name, text: i.text, href: i.href, product: toCard(x, i.key, i.image) }] : [];
      }),
    },
    rows: Object.fromEntries(ROW_KEYS.map((k, i) => [k, { ...c[k], items: c[k].items.length ? cards(c[k].items) : auto[i] }])) as Record<RowKey, HomeData["rows"][RowKey]>,
    banner: c.banner,
    colours: {
      ...c.colours,
      items: COLOURS.flatMap(({ key, label }) => {
        const same = palette.filter((x) => colourOf(x.colors.body) === key);
        return same.length ? [{ key, label, count: same.length, product: toCard(same[0]) }] : [];
      }),
    },
    services: c.services,
    journal: { ...c.journal, posts },
    occasions: { ...c.occasions, items: byOccasion.filter((x) => x.occasion).map((x) => ({ name: x.occasion, image: c.occasions.photos.find((f) => f.occasion.toLowerCase() === x.occasion.toLowerCase())?.image ?? "", product: toCard(x) })) },
    bridal: { ...c.bridal, items: cards(c.bridal.items) },
    details: { ...c.details, product: link(P.get(c.details.slug)) },
    spotlight: c.spotlight,
    testimonials: { ...c.testimonials, items: reviews },
    press: c.press,
    celebs: { ...c.celebs, items: linked(c.celebs.items) },
    brides: { ...c.brides, items: linked(c.brides.items) },
    visit: { ...c.visit, stores: stores.map(({ id, name, address, city, phone, hours, mapUrl }) => ({ id, name, address, city, phone, hours, mapUrl })) },
    footer: c.footer,
  };
});

/** What a shop or category link shows, as filters. Any other link shows the newest products. */
function filtersOf(href: string): Filters {
  const u = new URL(href || "/shop", "http://x");
  const q = (k: string) => u.searchParams.get(k) || undefined;
  const n = (k: string) => Number(q(k)) || undefined;
  return {
    category: u.pathname.match(/^\/category\/([\w-]+)$/)?.[1] ?? q("category"),
    q: q("q"),
    occasion: q("occasion"),
    fabric: q("fabric"),
    colour: q("colour"),
    pattern: q("pattern"),
    min: n("min"),
    max: n("max"),
    ready: q("ready") === "1",
    sale: u.pathname === "/sale" || q("sale") === "1",
    sort: q("sort") as Filters["sort"],
  };
}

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
