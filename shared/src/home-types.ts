import { z } from "zod";

/* ------------------------------------------------------------------ */
/* Homepage content, as stored in settings.key = "home"                 */
/* ------------------------------------------------------------------ */
export const SECTION_KEYS = ["hero", "styles", "pick", "rack", "lookbook", "muses", "occasions", "bridal", "spotlight", "celebs", "testimonials", "brides", "press", "visit"] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];

export const SECTION_LABELS: Record<SectionKey, string> = {
  hero: "Opening film",
  styles: "Shop by style",
  pick: "Signature suits (carousel)",
  rack: "The colour rail",
  lookbook: "Lookbook photos",
  muses: "New in (carousel)",
  occasions: "Shop by occasion",
  bridal: "Shaadi edit (carousel)",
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

const heading = { eyebrow: txt(), pre: txt(120), word: txt(60), sub: txt(240) };
/** Links may be site paths, anchors, https, mailto: or tel: — never javascript: */
const href = z
  .string()
  .trim()
  .max(300)
  .refine((v) => /^(\/(?![\/\\])|#|https:\/\/|mailto:|tel:)/.test(v), "Links must start with /, #, https://, mailto: or tel:");
const link = z.object({ label: txt(60).min(1, "Every link needs a label"), href });

/** A row of a product section: which product, and optionally a different photo for the homepage. */
const picks = (max: number) => z.array(z.object({ key: txt(40), slug, image: media })).min(1).max(max);

export const HomeSchema = z.object({
  layout: z
    .array(z.object({ key: z.enum(SECTION_KEYS), enabled: z.boolean() }))
    .min(1)
    .max(SECTION_KEYS.length)
    .refine((l) => new Set(l.map((x) => x.key)).size === l.length, "Each section can appear once"),
  hero: z.object({
    title: txt(120).min(1, "Add a headline"),
    sub: txt(200),
    cta1Label: txt(40),
    cta1Href: txt(200),
    cta2Label: txt(40),
    cta2Href: txt(200),
    /** Shown instead of the showroom film when set. */
    image: media,
  }),
  /** Tiles come from the live categories. */
  styles: z.object(heading),
  pick: z.object({ ...heading, items: picks(16) }),
  rack: z.object({ ...heading, items: picks(40) }),
  /** Large model photos. Hidden while empty. */
  lookbook: z.object({
    ...heading,
    items: z.array(z.object({ key: txt(40), image: media.refine((v) => v !== "", "Add a photo"), title: txt(60).min(1, "Every photo needs a title"), caption: txt(120), slug: z.string().trim().max(120) })).max(8),
  }),
  muses: z.object({ ...heading, items: picks(16) }),
  /** Links come from the occasions set on live products. */
  occasions: z.object(heading),
  bridal: z.object({ ...heading, cta: txt(60), items: picks(12) }),
  /** How made-to-measure works, as numbered steps. Hidden while empty. */
  spotlight: z.object({ ...heading, items: z.array(z.object({ key: txt(40), title: txt(60).min(1, "Every step needs a title"), text: txt(280) })).max(5) }),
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
  nav: z.object({ links: z.array(link).min(1).max(12) }),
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
export type Heading = { eyebrow: string; pre: string; word: string; sub: string };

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

export type HomeData = {
  order: SectionKey[];
  hero: HomeConfig["hero"];
  styles: Heading & { items: { slug: string; name: string; product: HCard }[] };
  pick: Heading & { items: HCard[] };
  rack: Heading & { items: HCard[] };
  lookbook: Heading & { items: (HomeConfig["lookbook"]["items"][number] & { product?: HLink })[] };
  muses: Heading & { items: HCard[] };
  occasions: Heading & { items: { name: string; product: HCard }[] };
  bridal: Heading & { cta: string; items: HCard[] };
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
