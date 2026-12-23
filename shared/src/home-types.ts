import { z } from "zod";
import type { GarmentKind, Silk } from "./data";

/* ------------------------------------------------------------------ */
/* Homepage content, as stored in settings.key = "home"                 */
/* ------------------------------------------------------------------ */
export const SECTION_KEYS = ["hero", "look", "pick", "lookbook", "rack", "muses", "spotlight", "drape", "reels", "bridal", "brides", "celebs", "testimonials", "press"] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];

export const SECTION_LABELS: Record<SectionKey, string> = {
  hero: "Hero — showroom banner",
  look: "Try the Look",
  pick: "Pick a Suit (fan cards)",
  lookbook: "The Lookbook (model photos)",
  rack: "The Rack",
  muses: "Ten Muses",
  spotlight: "On the Model (scroll story)",
  drape: "Feel the Flow",
  reels: "Suits in Motion (reels)",
  bridal: "Shaadi Edit",
  brides: "Real Brides",
  celebs: "Celebrity Closet",
  testimonials: "Customer love (testimonials)",
  press: "As seen in (press)",
};

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Colours must be #RRGGBB");
const txt = (max = 160) => z.string().trim().max(max);
const slug = z.string().trim().min(1, "Pick a product for every row").max(120);
const media = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^(\/uploads\/|\/images\/|https:\/\/)/.test(v), "Media must be an upload, /images/… or https:// URL");

const heading = { eyebrow: txt(), pre: txt(60), word: txt(60), sub: txt(240) };
/** Links may be site paths, anchors, https, mailto: or tel: — never javascript: */
const href = z
  .string()
  .trim()
  .max(300)
  .refine((v) => /^(\/(?![\/\\])|#|https:\/\/|mailto:|tel:)/.test(v), "Links must start with /, #, https://, mailto: or tel:");
const link = z.object({ label: txt(60).min(1, "Every link needs a label"), href });

export const DEFAULT_MARQUEE = ["Every thread an offering", "Woven by hand", "Worn in devotion"];

export const HomeSchema = z.object({
  layout: z
    .array(z.object({ key: z.enum(SECTION_KEYS), enabled: z.boolean() }))
    .min(1)
    .max(SECTION_KEYS.length)
    .refine((l) => new Set(l.map((x) => x.key)).size === l.length, "Each section can appear once"),
  intro: z.object({ enabled: z.boolean() }),
  ticker: z.object({ enabled: z.boolean(), items: z.array(txt(80).min(1)).min(1).max(20) }),
  hero: z.object({
    eyebrow: txt(),
    title: txt(80),
    highlight: txt(60),
    aside: txt(120),
    asideSub: txt(160),
    cta1Label: txt(40),
    cta1Href: txt(200),
    cta2Label: txt(40),
    cta2Href: txt(200),
    image: media,
  }),
  look: z.object({
    ...heading,
    looks: z
      .array(
        z.object({
          key: txt(40),
          slug,
          blouse: hex,
          skin: z.number().int().min(0).max(4),
          image: media,
          pieces: z.array(z.object({ slug, x: z.number().min(0).max(100), y: z.number().min(0).max(100) })).min(1).max(8),
        }),
      )
      .min(1)
      .max(12),
  }),
  pick: z.object({ ...heading, items: z.array(z.object({ key: txt(40), slug, card: hex, image: media })).min(1).max(16) }),
  rack: z.object({ ...heading, items: z.array(z.object({ key: txt(40), slug, image: media })).min(1).max(40) }),
  /** Editorial grid of model photos. Hidden while empty. */
  lookbook: z.object({
    ...heading,
    items: z.array(z.object({ key: txt(40), image: media.refine((v) => v !== "", "Add a photo"), title: txt(60).min(1, "Every photo needs a title"), caption: txt(120), slug: z.string().trim().max(120) })).max(8),
  }),
  /** Pinned photo that changes as the story scrolls. Hidden while empty. */
  spotlight: z.object({
    ...heading,
    items: z.array(z.object({ key: txt(40), image: media.refine((v) => v !== "", "Add a photo"), title: txt(60).min(1, "Every step needs a title"), text: txt(280), slug: z.string().trim().max(120) })).max(5),
  }),
  muses: z.object({ ...heading, marquee: z.array(txt(80).min(1)).max(8).default(DEFAULT_MARQUEE), items: z.array(z.object({ key: txt(40), slug, bg: hex, tag: txt(40), image: media })).min(1).max(16) }),
  drape: z.object({ ...heading, video: media, image: media, cta: txt(60), items: z.array(z.object({ key: txt(40), slug, image: media })).min(1).max(6) }),
  reels: z.object({ ...heading, items: z.array(z.object({ key: txt(40), slug, desc: txt(240), from: hex, to: hex, image: media })).min(1).max(12) }),
  bridal: z.object({ ...heading, cta: txt(60), items: z.array(z.object({ key: txt(40), slug, bg: hex, image: media })).min(1).max(12) }),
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

/** A silk resolved from the catalogue. `id` is the stable item key (used for photo keys); `slug` is the product. */
export type HSilk = Silk & { slug: string; kind: GarmentKind | "jewellery"; stock: number };

export type HLookPiece = { slug: string; name: string; kind: string; price: number; color: string; x: number; y: number };
export type HLook = { id: string; slug: string; name: string; silk: HSilk; blouse: string; skin: string; image?: string; pieces: HLookPiece[] };

export type HomeData = {
  order: SectionKey[];
  intro: boolean;
  ticker: string[] | null;
  hero: HomeConfig["hero"] & { looks: HLook[] };
  look: Heading & { looks: HLook[] };
  pick: Heading & { items: (HSilk & { card: string })[] };
  rack: Heading & { items: HSilk[] };
  lookbook: Heading & { items: (HomeConfig["lookbook"]["items"][number] & { product?: HLink })[] };
  spotlight: Heading & { items: (HomeConfig["spotlight"]["items"][number] & { product?: HLink })[] };
  muses: Heading & { marquee: string[]; items: (HSilk & { bg: string; tag: string })[] };
  drape: Heading & { video: string; image: string; cta: string; items: HSilk[] };
  reels: Heading & { items: (HSilk & { desc: string; scene: [string, string] })[] };
  bridal: Heading & { cta: string; items: (HSilk & { bg: string })[] };
  testimonials: Heading & { items: HQuote[] };
  press: Heading & { items: HomeConfig["press"]["items"] };
  celebs: Heading & { items: (HomeConfig["celebs"]["items"][number] & { product?: HLink })[] };
  brides: Heading & { items: (HomeConfig["brides"]["items"][number] & { product?: HLink })[] };
  footer: HomeConfig["footer"];
};

export type HLink = { slug: string; name: string; price: number };
export type HQuote = { key: string; name: string; city: string; quote: string; rating: number; image: string; product?: HLink };

export type FooterData = HomeConfig["footer"];

/** The bar at the top of the store: everyday announcement, or a live sale with its countdown. */
export type Announcement = { text: string; href: string; bg: string; endsAt?: string } | null;
