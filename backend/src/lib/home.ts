import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { cache } from "~/http/next";
import { BRIDAL, KIND_LABEL, LOOKS, MUSES, PICK_SILKS, RACK, REELS, SKIN, TICKER, slugify, type GarmentKind, type Pattern } from "@gv/shared/data";
import { getDb, schema as s } from "@gv/db";
import { syncSales } from "./sales";
import { DEFAULT_MARQUEE, HomeSchema, SECTION_KEYS, type HLink, type HLook, type HomeConfig, type HomeData, type HQuote, type HSilk } from "@gv/shared/home-types";

const JEWELLERY = [
  ["maang-tikka", 50, 8],
  ["jhumka-earrings", 58, 14],
  ["kada-bangles-pair", 32, 44],
  ["embroidered-potli", 70, 52],
] as const;

/** The original homepage, used until an admin saves their own version (and to fill any missing block). */
export const DEFAULT_HOME: HomeConfig = {
  layout: SECTION_KEYS.map((key) => ({ key, enabled: true })),
  intro: { enabled: true },
  ticker: { enabled: true, items: TICKER },
  hero: {
    eyebrow: "Couture salwar suits · Made to your size",
    title: "Suits that",
    highlight: "fit like yours.",
    aside: "Stitched to order, embroidered by hand.",
    asideSub: "Pick a size or send your measurements. Custom fit costs nothing extra.",
    cta1Label: "Shop suits",
    cta1Href: "/shop",
    cta2Label: "Book a video call",
    cta2Href: "/appointments",
    image: "",
  },
  look: {
    eyebrow: "",
    pre: "Try the",
    word: "Look.",
    sub: "Eight suits, styled head to toe. Tap a look to see every piece.",
    looks: LOOKS.map((l) => ({
      key: l.id,
      slug: slugify(l.name),
      blouse: l.blouse,
      skin: Math.max(0, SKIN.indexOf(l.skin)),
      image: "",
      pieces: [
        { slug: slugify(l.name), x: 50, y: 50 },
        { slug: "matching-dupatta", x: 66, y: 30 },
        ...JEWELLERY.map(([slug, x, y]) => ({ slug, x, y })),
      ],
    })),
  },
  pick: { eyebrow: "", pre: "Pick a", word: "Suit", sub: "", items: PICK_SILKS.map((x) => ({ key: x.id, slug: slugify(x.name), card: x.card, image: "" })) },
  rack: { eyebrow: "", pre: "Every suit, on the", word: "rail.", sub: "Swipe the rail. Tap a garment to bring it forward.", items: RACK.map((x) => ({ key: x.id, slug: slugify(x.name), image: "" })) },
  muses: {
    eyebrow: "The Muse",
    pre: "Ten suits.",
    word: "Ten muses.",
    sub: "Our karigars' ten favourites, each worn by the woman who inspired it.",
    marquee: DEFAULT_MARQUEE,
    items: MUSES.map((x) => ({ key: x.id, slug: slugify(x.name), bg: x.bg, tag: x.tag, image: "" })),
  },
  drape: {
    eyebrow: "",
    pre: "Feel the",
    word: "flow",
    sub: "",
    video: "",
    image: "",
    cta: "Purchase the Collection",
    items: [MUSES[4], MUSES[2], MUSES[3]].map((x) => ({ key: x.id, slug: slugify(x.name), image: "" })),
  },
  reels: {
    eyebrow: "The reel room",
    pre: "Suits,",
    word: "in motion.",
    sub: "Watch how each suit moves. Tap a reel to open the story.",
    items: REELS.map((x) => ({ key: x.id, slug: slugify(x.name), desc: x.desc, from: x.scene[0], to: x.scene[1], image: "" })),
  },
  bridal: {
    eyebrow: "Haldi to reception · The wedding season edit",
    pre: "The Shaadi",
    word: "Edit",
    sub: "",
    cta: "Add to cart",
    items: BRIDAL.map((x) => ({ key: x.id, slug: slugify(x.name), bg: x.bg, image: "" })),
  },
  lookbook: {
    eyebrow: "The lookbook",
    pre: "Worn,",
    word: "not just hung.",
    sub: "Every suit is shot on a real model in our atelier, so you see how it falls before it is stitched for you.",
    items: [
      { key: "lb1", image: "/images/models/lb-2.webp", title: "The ivory drape", caption: "Mul cotton kurta, maroon zari dupatta", slug: "ivory-mul-suit" },
      { key: "lb2", image: "/images/models/lb-1.webp", title: "Walk-in fitting", caption: "Straight kurta, full-length dupatta", slug: "ivory-chikankari-suit" },
      { key: "lb3", image: "/images/models/lb-4.webp", title: "Festive ease", caption: "Gota border, soft georgette", slug: "maroon-mehfil-suit" },
      { key: "lb4", image: "/images/models/lb-3.webp", title: "Day to dusk", caption: "Tailored salwar, side-slit kurta", slug: "" },
      { key: "lb5", image: "/images/models/lb-5.webp", title: "The quiet smile", caption: "Chikankari yoke, scalloped edge", slug: "" },
    ],
  },
  spotlight: {
    eyebrow: "On the model",
    pre: "One suit,",
    word: "three moments.",
    sub: "",
    items: [
      { key: "sp1", image: "/images/models/sp-1.webp", title: "Choose the cloth", text: "Browse our rails or the catalogue and pick the fabric, colour and work you love. Every piece is made only after you order.", slug: "" },
      { key: "sp2", image: "/images/models/sp-2.webp", title: "Fit it to you", text: "Pick a standard size or send your measurements. Sleeve, neckline and length changes cost nothing extra.", slug: "" },
      { key: "sp3", image: "/images/models/sp-3.webp", title: "Wear it your way", text: "Hand-finished in 7–12 days and shipped across India, ready for your moment.", slug: "ivory-mul-suit" },
    ],
  },
  testimonials: { eyebrow: "Customer love", pre: "Fits that", word: "made their day.", sub: "Straight from verified orders.", fromReviews: true, items: [] },
  press: { eyebrow: "As seen in", pre: "In the", word: "press.", sub: "", items: [] },
  celebs: { eyebrow: "Celebrity closet", pre: "Spotted in", word: "GeetVastra.", sub: "", items: [] },
  brides: { eyebrow: "Real brides", pre: "Our brides,", word: "their stories.", sub: "Shared by GeetVastra brides from their big day.", items: [] },
  announcement: { enabled: true, text: "Free shipping above ₹10,000 · Custom fitting at no extra cost", href: "/shop", bg: "#3A0F1B" },
  nav: {
    links: [
      { href: "/", label: "Home" },
      { href: "/shop", label: "Shop all" },
      { href: "/shop?sort=new", label: "New in" },
      { href: "/category/salwar-suits", label: "Salwar Suits" },
      { href: "/category/sharara-gharara", label: "Sharara" },
      { href: "/category/anarkalis", label: "Anarkalis" },
      { href: "/category/shaadi-edit", label: "Shaadi Edit" },
      { href: "/shop?ready=1", label: "Ready to Ship" },
      { href: "/sale", label: "Sale" },
      { href: "/appointments", label: "Book a call" },
    ],
  },
  seo: { title: "GeetVastra — Salwar suits made to your size", description: "Couture salwar suits, sharara sets and anarkalis, stitched to order in your size with free custom fitting. Shop online across India." },
  footer: {
    line1: "Stitched with heritage.",
    line2: "Made for",
    highlight: "today.",
    brand: "GeetVastra",
    columns: [
      { heading: "Shop", links: [["Salwar suits", "/category/salwar-suits"], ["Sharara & gharara", "/category/sharara-gharara"], ["Anarkalis", "/category/anarkalis"], ["Shaadi edit", "/category/shaadi-edit"], ["Ready to ship", "/shop?ready=1"], ["Dupattas", "/category/dupattas"]] },
      { heading: "Explore", links: [["Our story", "/about"], ["Journal & lookbooks", "/journal"], ["Book an appointment", "/appointments"], ["Our stores", "/stores"], ["Gift cards", "/gift-cards"], ["Wishlist", "/wishlist"]] },
      { heading: "Support", links: [["Contact us", "/contact"], ["Track your order", "/account/orders"], ["Size guide", "/policies/size-guide"], ["FAQs", "/policies/faq"], ["Shipping & returns", "/policies/shipping"]] },
      { heading: "Legal", links: [["Terms", "/policies/terms"], ["Privacy policy", "/policies/privacy"], ["Returns policy", "/policies/returns"]] },
    ].map((c) => ({ heading: c.heading, links: c.links.map(([label, href]) => ({ label, href })) })),
    newsletter: { enabled: true, title: "Stay in the loop", text: "New collections, festive drops and early access to sales. No spam." },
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

function toSilk(p: Prod, key: string, image?: string): HSilk {
  return {
    id: key,
    slug: p.slug,
    name: p.name,
    line: p.line,
    price: p.price,
    mrp: p.mrp ?? undefined,
    body: p.colors.body,
    border: p.colors.border,
    accent: p.colors.accent,
    pattern: p.pattern as Pattern,
    kind: p.kind as GarmentKind | "jewellery",
    stock: p.stock,
    image: image || p.images[0] || undefined,
  };
}

/** Everything the homepage renders, resolved against live products (drafts and deleted products are skipped). */
export const getHomeData = cache(async (): Promise<HomeData> => {
  await syncSales();
  const c = await getHomeConfig();
  const slugs = new Set<string>();
  c.look.looks.forEach((l) => (slugs.add(l.slug), l.pieces.forEach((p) => slugs.add(p.slug))));
  for (const b of [c.pick, c.rack, c.muses, c.drape, c.reels, c.bridal]) b.items.forEach((i) => slugs.add(i.slug));
  for (const b of [c.celebs, c.brides, c.lookbook, c.spotlight]) b.items.forEach((i) => i.slug && slugs.add(i.slug));
  const db = await getDb();
  const rows = slugs.size ? await db.select().from(s.products).where(and(inArray(s.products.slug, [...slugs]), eq(s.products.status, "active"))) : [];
  const P = new Map(rows.map((p) => [p.slug, p]));

  const items = <T extends { key: string; slug: string; image: string }, X>(list: T[], extra: (i: T) => X) =>
    list.flatMap((i) => {
      const p = P.get(i.slug);
      return p ? [{ ...toSilk(p, i.key || i.slug, i.image), ...extra(i) }] : [];
    });

  const looks: HLook[] = c.look.looks.flatMap((l) => {
    const p = P.get(l.slug);
    if (!p) return [];
    const silk = toSilk(p, "look-" + l.key, l.image);
    return [
      {
        id: l.key || l.slug,
        slug: l.slug,
        name: p.name,
        silk: { ...silk, accent: l.blouse },
        blouse: l.blouse,
        skin: SKIN[l.skin] ?? SKIN[0],
        image: l.image || p.images[0] || undefined,
        pieces: l.pieces.flatMap((pc) => {
          const q = P.get(pc.slug);
          if (!q) return [];
          const kind = KIND_LABEL[q.kind] ?? "Piece";
          return [{ slug: q.slug, name: q.name, kind, price: q.price, color: q.kind === "jewellery" ? q.colors.body : q.slug === "matching-dupatta" ? l.blouse : q.colors.body, x: pc.x, y: pc.y }];
        }),
      },
    ];
  });

  return {
    order: c.layout.filter((x) => x.enabled).map((x) => x.key),
    intro: c.intro.enabled,
    ticker: c.ticker.enabled ? c.ticker.items : null,
    hero: { ...c.hero, looks },
    look: { ...c.look, looks },
    pick: { ...c.pick, items: items(c.pick.items, (i) => ({ card: i.card })) },
    rack: { ...c.rack, items: items(c.rack.items, () => ({})) },
    lookbook: { ...c.lookbook, items: c.lookbook.items.map((i) => ({ ...i, product: link(P.get(i.slug)) })) },
    spotlight: { ...c.spotlight, items: c.spotlight.items.map((i) => ({ ...i, product: link(P.get(i.slug)) })) },
    muses: { ...c.muses, items: items(c.muses.items, (i) => ({ bg: i.bg, tag: i.tag })) },
    drape: { ...c.drape, items: items(c.drape.items, () => ({})) },
    reels: { ...c.reels, items: items(c.reels.items, (i) => ({ desc: i.desc, scene: [i.from, i.to] as [string, string] })) },
    bridal: { ...c.bridal, items: items(c.bridal.items, (i) => ({ bg: i.bg })) },
    testimonials: { ...c.testimonials, items: await quotes(c.testimonials) },
    press: c.press,
    celebs: { ...c.celebs, items: c.celebs.items.map((i) => ({ ...i, product: link(P.get(i.slug)) })) },
    brides: { ...c.brides, items: c.brides.items.map((i) => ({ ...i, product: link(P.get(i.slug)) })) },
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
