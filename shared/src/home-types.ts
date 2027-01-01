import { z } from "zod";

/* ------------------------------------------------------------------ */
/* Homepage content, as stored in settings.key = "home"                 */
/* ------------------------------------------------------------------ */
export const SECTION_KEYS = [
  "hero", "best", "arrivals", "styles", "pick", "fabrics", "shararas", "models", "festive", "occasions", "velvet", "bridal", "banner", "everyday",
  "colours", "details", "spotlight", "services", "celebs", "testimonials", "brides", "journal", "press", "visit", "rack", "extra1", "extra2",
] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];

/** Product rows that fill themselves from their "View all" link, unless products are picked by hand. */
export const ROW_KEYS = ["best", "arrivals", "shararas", "festive", "velvet", "everyday", "extra1", "extra2"] as const;
export type RowKey = (typeof ROW_KEYS)[number];

export const SECTION_LABELS: Record<SectionKey, string> = {
  hero: "Opening slider",
  best: "Best sellers (product row)",
  arrivals: "New arrivals (product row)",
  shararas: "Shararas & ghararas (product row)",
  festive: "Festive edit (product row)",
  velvet: "Velvet edit (product row)",
  everyday: "Everyday cottons (product row)",
  extra1: "Extra product row 1",
  extra2: "Extra product row 2",
  banner: "Wide photo banner",
  colours: "Shop by colour",
  services: "What we offer (cards)",
  journal: "Latest from the journal",
  styles: "Shop by style",
  pick: "Signature suits (carousel)",
  models: "Model slider",
  rack: "The colour rail",
  fabrics: "Feel the fabric (names with changing photo)",
  occasions: "Shop by occasion",
  bridal: "Shaadi edit (carousel)",
  details: "Close look (photo with details)",
  spotlight: "Made to measure (steps)",
  celebs: "Celebrity closet",
  testimonials: "Customer reviews",
  brides: "Real brides",
  press: "Press",
  visit: "Visit us",
};

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Colours must be #RRGGBB");
const txt = (max = 160) => z.string().trim().max(max);
const slug = z.string().trim().min(1, "Pick a product for every row").max(120);
const media = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^(\/uploads\/|\/images\/|https:\/\/)/.test(v), "Media must be an upload, /images/… or https:// URL");

/** Links may be site paths, anchors, https, mailto: or tel: — never javascript: */
const href = z
  .string()
  .trim()
  .max(300)
  .refine((v) => /^(\/(?![\/\\])|#|https:\/\/|mailto:|tel:)/.test(v), "Links must start with /, #, https://, mailto: or tel:");
/** `moreLabel` and `moreHref` make the button under the section. Leave either empty to hide it. */
const heading = { eyebrow: txt(), pre: txt(120), word: txt(60), sub: txt(240), moreLabel: txt(40), moreHref: z.union([z.literal(""), href]) };
const link = z.object({ label: txt(60).min(1, "Every link needs a label"), href });

/** A row of a product section: which product, and optionally a different photo for the homepage. */
const picks = (max: number) => z.array(z.object({ key: txt(40), slug, image: media })).min(1).max(max);

const row = z.object({ ...heading, items: z.array(z.object({ key: txt(40), slug, image: media })).max(16) });

export const HomeSchema = z.object({
  layout: z
    .array(z.object({ key: z.enum(SECTION_KEYS), enabled: z.boolean() }))
    .min(1)
    .max(SECTION_KEYS.length)
    .refine((l) => new Set(l.map((x) => x.key)).size === l.length, "Each section can appear once"),
  hero: z.object({
    slides: z
      .array(
        z.object({
          key: txt(40),
          image: media.refine((v) => v !== "", "Every slide needs a photo"),
          /** Upright version for phones; the wide photo is cropped when this is empty. */
          mobile: media,
          title: txt(120).min(1, "Every slide needs a headline"),
          sub: txt(200),
          ctaLabel: txt(40),
          ctaHref: z.union([z.literal(""), href]),
        }),
      )
      .min(1, "Keep at least one slide")
      .max(6),
  }),
  /** Tiles come from the live categories. */
  styles: z.object(heading),
  /** `image` is the tall model photo beside the row; without it the row runs full width. */
  pick: z.object({ ...heading, items: picks(16) }),
  rack: z.object({ ...heading, items: picks(40) }),
  /** Slider of model photos. Hidden while empty. */
  models: z.object({
    ...heading,
    items: z.array(z.object({ key: txt(40), image: media.refine((v) => v !== "", "Add a photo"), title: txt(60).min(1, "Every photo needs a title"), caption: txt(120), slug: z.string().trim().max(120) })).max(12),
  }),
  /** One model photo; each point is a place on it (x and y in percent) that the photo zooms to. Hidden without a photo or points. */
  details: z.object({
    ...heading,
    image: media,
    slug: z.string().trim().max(120),
    points: z.array(z.object({ key: txt(40), x: z.number().min(0).max(100), y: z.number().min(0).max(100), title: txt(60).min(1, "Every detail needs a title"), text: txt(240) })).max(6),
  }),
  /** Fabric names in large type; the chosen one sets the photo and the colour of the section. */
  fabrics: z.object({
    ...heading,
    items: z.array(z.object({ key: txt(40), name: txt(40).min(1, "Every fabric needs a name"), text: txt(160), slug, image: media, href })).max(8),
  }),
  best: row,
  arrivals: row,
  shararas: row,
  festive: row,
  velvet: row,
  everyday: row,
  extra1: row,
  extra2: row,
  /** One wide photo with a headline over it. Hidden without a photo. */
  banner: z.object({ ...heading, image: media, mobile: media }),
  /** Tiles come from the colours of live products. */
  colours: z.object(heading),
  /** Help and services, as photo cards. Hidden while empty. */
  services: z.object({ ...heading, items: z.array(z.object({ key: txt(40), title: txt(60).min(1, "Every card needs a title"), text: txt(200), image: media, href: z.union([z.literal(""), href]) })).max(6) }),
  /** The three latest published posts. Hidden while there are none. */
  journal: z.object(heading),
  /** Links come from the occasions set on live products; `photos` picks the photo for each. */
  occasions: z.object({ ...heading, photos: z.array(z.object({ key: txt(40), occasion: txt(60).min(1, "Name the occasion"), image: media })).max(12) }),
  bridal: z.object({ ...heading, items: picks(12) }),
  /** How made-to-measure works, as numbered steps. Hidden while empty. */
  spotlight: z.object({ ...heading, image: media, items: z.array(z.object({ key: txt(40), title: txt(60).min(1, "Every step needs a title"), text: txt(280) })).max(5) }),
  /** Showroom photo with the stores from Admin → Stores. */
  visit: z.object({ ...heading, image: media }),
  /** Customer quotes: approved 4–5 star reviews and/or hand-picked quotes (with the customer's permission). */
  testimonials: z.object({
    ...heading,
    fromReviews: z.boolean(),
    items: z.array(z.object({ key: txt(40), name: txt(60).min(1, "Every quote needs a name"), city: txt(60), quote: txt(400).min(1, "Add the quote"), rating: z.number().int().min(1).max(5), image: media })).max(12),
  }),
  /** Real press coverage only. Hidden while empty. */
  press: z.object({ ...heading, items: z.array(z.object({ key: txt(40), name: txt(60).min(1, "Add the publication"), logo: media, quote: txt(200), href: z.union([z.literal(""), href]) })).max(12) }),
  /** Celebrities wearing GeetVastra, with permission to use the photo. Hidden while empty. */
  celebs: z.object({ ...heading, items: z.array(z.object({ key: txt(40), name: txt(60).min(1, "Add a name"), image: media.refine((v) => v !== "", "Add a photo"), slug: z.string().trim().max(120), caption: txt(160) })).max(12) }),
  /** Customers' wedding photos, shared with consent. Hidden while empty. */
  brides: z.object({ ...heading, items: z.array(z.object({ key: txt(40), name: txt(60).min(1, "Add the bride's name"), city: txt(60), image: media.refine((v) => v !== "", "Add a photo"), slug: z.string().trim().max(120), story: txt(300) })).max(12) }),
  /** Thin bar above the header on every page (a live sale's banner takes its place). */
  announcement: z.object({ enabled: z.boolean(), text: txt(140), href: z.union([z.literal(""), href]), bg: hex }),
  /** Main menu of the store header. */
  nav: z.object({
    links: z.array(link).max(12),
    /** Dropdowns: the first one opens the menu, the rest follow the plain links. `auto` lists the live categories. */
    menus: z
      .array(
        z.object({
          key: txt(40),
          label: txt(30).min(1, "Every dropdown needs a name"),
          groups: z.array(z.object({ key: txt(40), title: txt(40).min(1, "Every group needs a heading"), auto: z.boolean(), links: z.array(link).max(24) })).max(6),
          image: media,
          imageLabel: txt(60),
          imageHref: z.union([z.literal(""), href]),
        }),
      )
      .max(5),
  }),
  /** Window that opens once for a visitor. Closing it keeps it away for `days`. */
  popup: z.object({
    enabled: z.boolean(),
    image: media,
    title: txt(80),
    text: txt(240),
    /** ask for a mobile number, with an optional email */
    signup: z.boolean(),
    ctaLabel: txt(40),
    ctaHref: z.union([z.literal(""), href]),
    delay: z.number().int().min(0).max(120),
    days: z.number().int().min(1).max(365),
  }),
  /** Homepage title and description for Google and link previews. */
  seo: z.object({ title: txt(70), description: txt(170) }),
  footer: z.object({
    line1: txt(80),
    line2: txt(80),
    highlight: txt(40),
    brand: txt(40),
    columns: z.array(z.object({ heading: txt(40).min(1, "Every column needs a heading"), links: z.array(link).max(10) })).max(6),
    newsletter: z.object({ enabled: z.boolean(), title: txt(60), text: txt(200) }),
    social: z.array(link).max(8),
    copyright: txt(200),
  }),
});
export type HomeConfig = z.infer<typeof HomeSchema>;
export type HomeBlock = Exclude<keyof HomeConfig, never>;

/* ------------------------------------------------------------------ */
/* Resolved data handed to the (client) section components              */
/* ------------------------------------------------------------------ */
export type Heading = { eyebrow: string; pre: string; word: string; sub: string; moreLabel: string; moreHref: string };

/** A product resolved from the catalogue, with what a product card needs. `key` is the row's own key. */
export type HCard = {
  key: string;
  id: number;
  slug: string;
  name: string;
  line: string;
  kind: string;
  pattern: string;
  colors: { body: string; border: string; accent: string };
  images: string[];
  price: number;
  mrp: number | null;
  stock: number;
  occasion: string;
  sizes: string[];
  madeToOrder: boolean;
  rating: number;
  reviewCount: number;
};
export type HStore = { id: number; name: string; address: string; city: string; phone: string; hours: string; mapUrl: string };

export type HPost = { slug: string; type: "blog" | "lookbook"; title: string; excerpt: string; cover: string };

export type HomeData = {
  order: SectionKey[];
  hero: HomeConfig["hero"];
  styles: Heading & { items: { slug: string; name: string; image: string; product: HCard }[] };
  pick: Heading & { items: HCard[] };
  models: Heading & { items: (HomeConfig["models"]["items"][number] & { product?: HLink })[] };
  rack: Heading & { items: HCard[] };
  fabrics: Heading & { items: { key: string; name: string; text: string; href: string; product: HCard }[] };
  /** The self-filling product rows, by section. */
  rows: Record<RowKey, Heading & { items: HCard[] }>;
  banner: HomeConfig["banner"];
  colours: Heading & { items: { key: string; label: string; count: number; product: HCard }[] };
  services: HomeConfig["services"];
  journal: Heading & { posts: HPost[] };
  occasions: Heading & { items: { name: string; image: string; product: HCard }[] };
  bridal: Heading & { items: HCard[] };
  details: HomeConfig["details"] & { product?: HLink };
  spotlight: HomeConfig["spotlight"];
  testimonials: Heading & { items: HQuote[] };
  press: HomeConfig["press"];
  celebs: Heading & { items: (HomeConfig["celebs"]["items"][number] & { product?: HLink })[] };
  brides: Heading & { items: (HomeConfig["brides"]["items"][number] & { product?: HLink })[] };
  visit: HomeConfig["visit"] & { stores: HStore[] };
  footer: HomeConfig["footer"];
};

export type HLink = { slug: string; name: string; price: number };
export type HQuote = { key: string; name: string; city: string; quote: string; rating: number; image: string; product?: HLink };

export type FooterData = HomeConfig["footer"];

/** The bar at the top of the store: everyday announcement, or a live sale with its countdown. */
export type Announcement = { text: string; href: string; bg: string; endsAt?: string } | null;
