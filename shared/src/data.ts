export type Pattern = "checks" | "buti" | "stripes" | "plain" | "temple" | "zari";

export type Silk = {
  id: string;
  name: string;
  line: string;
  price: number;
  mrp?: number;
  body: string;
  border: string;
  accent: string;
  pattern: Pattern;
  /** Optional real photo in /public/images, e.g. "/images/koorai-check.jpg" */
  image?: string;
};

export type GarmentKind = "suit" | "anarkali" | "sharara" | "palazzo" | "kurta" | "coord" | "dupatta";

export const KIND_LABEL: Record<string, string> = {
  suit: "Salwar suit",
  anarkali: "Anarkali",
  sharara: "Sharara set",
  palazzo: "Palazzo set",
  kurta: "Kurta",
  coord: "Co-ord set",
  dupatta: "Dupatta",
  jewellery: "Jewellery",
};

export type RackItem = Silk & { kind: GarmentKind };

export const slugify = (t: string) =>
  t
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

export const inr = (n: number) => "₹" + new Intl.NumberFormat("en-IN").format(Math.round(n));

export const SKIN = ["#C68B65", "#B5774F", "#D9A07A", "#A86B47", "#CF9670"];

/* ---------- Pick a Suit (bright fan cards) ---------- */
export const PICK_SILKS: (Silk & { card: string })[] = [
  { id: "mango-yellow", name: "Genda Phool Suit", line: "Chanderi silk, gota patti", price: 8900, body: "#F4B400", border: "#B3121E", accent: "#7A1A0A", pattern: "temple", card: "#F2B705" },
  { id: "koorai-check", name: "Hariyali Kurta Set", line: "Cotton silk, mirror work", price: 7400, body: "#2E7D32", border: "#E9B949", accent: "#C2185B", pattern: "checks", card: "#22B14C" },
  { id: "murshidabad-maroon", name: "Maroon Mehfil Suit", line: "Velvet, dabka zardozi", price: 18600, body: "#8E1022", border: "#E9B949", accent: "#3A0A12", pattern: "buti", card: "#E52521" },
  { id: "monsoon", name: "Sawan Grey Suit", line: "Mul chanderi, thread work", price: 6900, body: "#56677A", border: "#C9A227", accent: "#1F2A44", pattern: "stripes", card: "#1E88E5" },
  { id: "sindoor", name: "Sindoor Gota Suit", line: "Georgette, gota patti", price: 12800, body: "#C1121F", border: "#F2C230", accent: "#7A0A12", pattern: "zari", card: "#F57C00" },
  { id: "magenta-shot", name: "Magenta Dori Suit", line: "Raw silk, dori embroidery", price: 11200, body: "#B0126E", border: "#E9B949", accent: "#3D1A78", pattern: "plain", card: "#5E35B1" },
  { id: "pink-check", name: "Gulabi Phulkari Suit", line: "Cotton, phulkari dupatta", price: 7900, body: "#E91E63", border: "#F2C230", accent: "#1F9D55", pattern: "checks", card: "#D81B60" },
  { id: "peacock", name: "Mor Pankh Suit", line: "Silk, resham embroidery", price: 13600, body: "#00838F", border: "#E9B949", accent: "#4A148C", pattern: "buti", card: "#00897B" },
];

/* ---------- The Rack ---------- */
export const RACK: RackItem[] = [
  { id: "r-blue-zari", kind: "suit", name: "Neelam Straight Suit", line: "Chanderi, zari buti", price: 9400, body: "#1E40AF", border: "#E9B949", accent: "#0B1E5B", pattern: "buti" },
  { id: "r-ivory", kind: "suit", name: "Ivory Chikankari Suit", line: "Mul cotton, Lucknowi chikan", price: 10900, body: "#F1E9DA", border: "#C9A227", accent: "#B3121E", pattern: "temple" },
  { id: "r-kooduli", kind: "suit", name: "Jamuni Bandhani Suit", line: "Bandhej silk, gota lace", price: 8300, body: "#7B2FBE", border: "#F59E0B", accent: "#F97316", pattern: "checks" },
  { id: "r-rani", kind: "suit", name: "Rani Pink Patiala", line: "Silk, patiala salwar", price: 15350, mrp: 17500, body: "#D6247A", border: "#E9B949", accent: "#7A1A3A", pattern: "temple" },
  { id: "r-lime", kind: "suit", name: "Lime Kota Suit", line: "Kota doria, contrast dupatta", price: 6700, body: "#A3B81C", border: "#B3121E", accent: "#5A1220", pattern: "stripes" },
  { id: "r-lavender", kind: "palazzo", name: "Lavender Palazzo Set", line: "Organza, silver thread", price: 9900, body: "#B794D9", border: "#D6D3D1", accent: "#6B21A8", pattern: "buti" },
  { id: "r-yellow-check", kind: "palazzo", name: "Haldi Palazzo Set", line: "Cotton silk, mirror yoke", price: 7200, body: "#EAB308", border: "#B3121E", accent: "#166534", pattern: "checks" },
  { id: "h-rainbow", kind: "sharara", name: "Satrangi Sharara Set", line: "Georgette, gota patti", price: 16600, body: "#DB2777", border: "#F59E0B", accent: "#2563EB", pattern: "stripes" },
  { id: "h-royal", kind: "sharara", name: "Royal Blue Gharara", line: "Silk gharara, zari", price: 18400, body: "#1D4ED8", border: "#F2C230", accent: "#DB2777", pattern: "zari" },
  { id: "h-peach", kind: "sharara", name: "Peach Sharara Set", line: "Organza, pearl work", price: 14100, body: "#F4A582", border: "#E9B949", accent: "#9F1239", pattern: "buti" },
  { id: "h-green", kind: "sharara", name: "Pista Sharara Set", line: "Chinon, resham", price: 12800, body: "#0F766E", border: "#DC2626", accent: "#F2C230", pattern: "temple" },
  { id: "b-green", kind: "kurta", name: "Bottle Green Kurta", line: "Silk, zari placket", price: 4200, body: "#166534", border: "#E9B949", accent: "#166534", pattern: "plain" },
  { id: "b-rani", kind: "kurta", name: "Rani Brocade Kurta", line: "Brocade, straight fit", price: 4600, body: "#DB2777", border: "#E9B949", accent: "#DB2777", pattern: "buti" },
  { id: "b-navy", kind: "coord", name: "Navy Co-ord Set", line: "Linen, short kurta + pants", price: 5600, body: "#1E3A8A", border: "#E9B949", accent: "#1E3A8A", pattern: "plain" },
  { id: "b-red", kind: "coord", name: "Kumkum Co-ord Set", line: "Cotton, gota edge", price: 5400, body: "#DC2626", border: "#F2C230", accent: "#DC2626", pattern: "plain" },
  { id: "b-gold", kind: "dupatta", name: "Tissue Gold Dupatta", line: "Tissue, gota border", price: 3900, body: "#D4A72C", border: "#FDE68A", accent: "#D4A72C", pattern: "zari" },
  { id: "b-orange", kind: "dupatta", name: "Phulkari Dupatta", line: "Hand phulkari, Punjab", price: 4300, body: "#EA580C", border: "#FDE68A", accent: "#EA580C", pattern: "plain" },
  { id: "d-crimson", kind: "anarkali", name: "Crimson Anarkali", line: "Silk anarkali, gold yoke", price: 19800, body: "#9F1239", border: "#E9B949", accent: "#9F1239", pattern: "buti" },
  { id: "d-teal", kind: "anarkali", name: "Teal Kalidar Anarkali", line: "Floor-length, zari hem", price: 17600, body: "#0E7490", border: "#E9B949", accent: "#0E7490", pattern: "stripes" },
];

export const RACK_FILTERS: { key: "all" | GarmentKind; label: string }[] = [
  { key: "all", label: "All pieces" },
  { key: "suit", label: "Salwar Suits" },
  { key: "sharara", label: "Sharara & Gharara" },
  { key: "anarkali", label: "Anarkalis" },
  { key: "palazzo", label: "Palazzo Sets" },
  { key: "coord", label: "Co-ords" },
  { key: "kurta", label: "Kurtas" },
  { key: "dupatta", label: "Dupattas" },
];

/* ---------- Try the Look ---------- */
export type LookPiece = { name: string; kind: string; price: number; color: string; x: number; y: number };
export type Look = { id: string; name: string; silk: Silk; blouse: string; skin: string; pieces: LookPiece[] };

const pieces = (suit: string, color: string, price: number): LookPiece[] => [
  { name: suit, kind: "Salwar suit", price, color, x: 50, y: 50 },
  { name: "Matching dupatta", kind: "Dupatta", price: 3800, color, x: 66, y: 30 },
  { name: "Maang tikka", kind: "Jewellery", price: 2400, color: "#D4A72C", x: 50, y: 8 },
  { name: "Jhumka earrings", kind: "Jewellery", price: 2900, color: "#D4A72C", x: 58, y: 14 },
  { name: "Kada bangles (pair)", kind: "Jewellery", price: 3500, color: "#D4A72C", x: 32, y: 44 },
  { name: "Embroidered potli", kind: "Jewellery", price: 2800, color: "#D4A72C", x: 70, y: 52 },
];

const lk = (id: string, name: string, s: Partial<Silk> & Pick<Silk, "body" | "border" | "pattern">, dupatta: string, skin: number, price: number): Look => ({
  id,
  name,
  silk: { id: "look-" + id, name, line: "", price, accent: dupatta, ...s } as Silk,
  blouse: dupatta,
  skin: SKIN[skin],
  pieces: pieces(name, s.body, price),
});

export const LOOKS: Look[] = [
  lk("1", "Ivory Gota Suit", { body: "#EFE3C8", border: "#C9A227", pattern: "temple" }, "#DB2777", 2, 11900),
  lk("2", "Blue Basant Suit", { body: "#1D4ED8", border: "#DB2777", pattern: "buti" }, "#DB2777", 0, 9400),
  lk("3", "Rani Patiala Suit", { body: "#E11D48", border: "#F2C230", pattern: "zari" }, "#1E3A8A", 1, 12600),
  lk("4", "Peacock Teal Suit", { body: "#0E9F9A", border: "#E9B949", pattern: "temple" }, "#7C2D12", 4, 10800),
  lk("5", "Violet Resham Suit", { body: "#6D28D9", border: "#F59E0B", pattern: "buti" }, "#15803D", 3, 9900),
  lk("6", "Tota Green Suit", { body: "#15803D", border: "#B91C1C", pattern: "checks" }, "#B91C1C", 0, 7600),
  lk("7", "Sindoor Shaadi Suit", { body: "#B91C1C", border: "#F2C230", pattern: "zari" }, "#14532D", 2, 18900),
  lk("8", "Haldi Mehendi Suit", { body: "#EAB308", border: "#9F1239", pattern: "temple" }, "#9F1239", 1, 8400),
];

/* ---------- Ten suits, ten muses ---------- */
export const MUSES: (Silk & { bg: string; tag: string })[] = [
  { id: "m1", name: "Swarna Tilla Suit", line: "Gold tissue, Kashmiri tilla", price: 16800, body: "#D4A72C", border: "#9F1239", accent: "#9F1239", pattern: "zari", bg: "#F5E6C4", tag: "Wedding · 01" },
  { id: "m2", name: "Neelambari Suit", line: "Indigo silk, silver zari", price: 13300, body: "#4338CA", border: "#D6D3D1", accent: "#312E81", pattern: "buti", bg: "#E0E7FF", tag: "Festive · 02" },
  { id: "m3", name: "Kesariya Farshi Salwar", line: "Rust red, farshi salwar", price: 15450, body: "#7F1D1D", border: "#E9B949", accent: "#450A0A", pattern: "temple", bg: "#F3D9D4", tag: "Heirloom · 03" },
  { id: "m4", name: "Wine Velvet Suit", line: "Silk velvet, dabka", price: 21200, body: "#831843", border: "#E9B949", accent: "#500724", pattern: "buti", bg: "#F5D0E0", tag: "Festive · 04" },
  { id: "m5", name: "Rani Lohri Suit", line: "Rani pink, gota checks", price: 11400, body: "#DB2777", border: "#F2C230", accent: "#831843", pattern: "checks", bg: "#FCE7F3", tag: "Festive · 05" },
  { id: "m6", name: "Kairi Green Suit", line: "Mul cotton, pink piping", price: 6600, body: "#65A30D", border: "#DB2777", accent: "#365314", pattern: "stripes", bg: "#ECFCCB", tag: "Everyday · 06" },
  { id: "m7", name: "Kaali Raat Suit", line: "Black velvet, gold zardozi", price: 19800, body: "#1C1917", border: "#E9B949", accent: "#B91C1C", pattern: "buti", bg: "#E7E5E4", tag: "Evening · 07" },
  { id: "m8", name: "Narangi Gharara", line: "Burnt orange, magenta dupatta", price: 17650, body: "#C2410C", border: "#E9B949", accent: "#BE185D", pattern: "zari", bg: "#FFEDD5", tag: "Festive · 08" },
  { id: "m9", name: "Panna Green Suit", line: "Emerald silk, red gota", price: 14200, body: "#047857", border: "#DC2626", accent: "#064E3B", pattern: "temple", bg: "#D1FAE5", tag: "Heirloom · 09" },
  { id: "m10", name: "Subah Grey Suit", line: "Grey-blue chanderi, checks", price: 7900, body: "#64748B", border: "#E9B949", accent: "#334155", pattern: "checks", bg: "#E2E8F0", tag: "Everyday · 10" },
];

/* ---------- Suits, in motion (reels) ---------- */
export const REELS = [
  { ...MUSES[9], desc: "A light chanderi for long summer days and chai on the terrace.", scene: ["#3F6212", "#0F766E"] },
  { ...MUSES[6], desc: "Black velvet with gold zardozi, made for winter evenings.", scene: ["#450A0A", "#1C1917"] },
  { ...MUSES[7], desc: "A burnt-orange gharara that turns every step into a twirl.", scene: ["#7C2D12", "#831843"] },
  { ...MUSES[8], desc: "Emerald silk with red gota, the colour of new beginnings.", scene: ["#BE185D", "#F9A8D4"] },
  { ...MUSES[0], desc: "Gold tissue with tilla work that catches every diya in the room.", scene: ["#92400E", "#FDE68A"] },
  { ...MUSES[3], desc: "Wine velvet for the girl who dances till the last song.", scene: ["#4C0519", "#9D174D"] },
  { ...MUSES[1], desc: "Indigo silk with silver zari for moonlit sangeets.", scene: ["#1E1B4B", "#4338CA"] },
];

/* ---------- Bridal / Shaadi ---------- */
export const BRIDAL: (Silk & { bg: string })[] = [
  { id: "br1", name: "Haldi Gota Sharara", line: "Turmeric yellow, rani gota", price: 34500, body: "#EAB308", border: "#BE123C", accent: "#BE123C", pattern: "zari", bg: "#D9E08A" },
  { id: "br2", name: "Sindoor Bridal Suit", line: "Vermilion velvet, gold zardozi", price: 48900, body: "#B91C1C", border: "#F2C230", accent: "#7F1D1D", pattern: "temple", bg: "#E4E36A" },
  { id: "br3", name: "Bandhej Sangeet Set", line: "Bandhani gharara, mirror work", price: 32400, body: "#DB2777", border: "#F59E0B", accent: "#831843", pattern: "buti", bg: "#F8D7C4" },
  { id: "br4", name: "Maroon Anand Karaj Suit", line: "Deep maroon, double dupatta", price: 56200, body: "#7F1D1D", border: "#E9B949", accent: "#450A0A", pattern: "zari", bg: "#E9D5C0" },
  { id: "br5", name: "Mehendi Green Sharara", line: "Bottle green, ruby gota", price: 36800, body: "#166534", border: "#DC2626", accent: "#14532D", pattern: "temple", bg: "#D7E8C8" },
  { id: "br6", name: "Rose Reception Anarkali", line: "Blush organza, silver zari", price: 38600, body: "#F9A8D4", border: "#E5E7EB", accent: "#BE185D", pattern: "buti", bg: "#F5E1E8" },
  { id: "br7", name: "Kumkum Roka Suit", line: "Kumkum red, gota patti", price: 29300, body: "#DC2626", border: "#EAB308", accent: "#991B1B", pattern: "zari", bg: "#F3DAA0" },
];

/* ---------- Any three, one price ---------- */
export const WEAVE_SILKS: Silk[] = [
  { id: "w1", name: "Ivory Mul Suit", line: "", price: 6400, body: "#EDE3CC", border: "#C9A227", accent: "#B45309", pattern: "zari" },
  { id: "w2", name: "Neela Aasmaan Suit", line: "", price: 6200, body: "#1D4ED8", border: "#F2C230", accent: "#1E3A8A", pattern: "buti" },
  { id: "w3", name: "Rust Check Suit", line: "", price: 5900, body: "#B45309", border: "#E9B949", accent: "#1E3A8A", pattern: "checks" },
  { id: "w4", name: "Rani Gota Kurta Set", line: "", price: 7350, body: "#DB2777", border: "#F2C230", accent: "#7A1A3A", pattern: "temple" },
  { id: "w5", name: "Maroon Cotton Suit", line: "", price: 5800, body: "#7F1D1D", border: "#E9B949", accent: "#450A0A", pattern: "zari" },
  { id: "w6", name: "Mayil Blue Suit", line: "", price: 6800, body: "#0E7490", border: "#E9B949", accent: "#4C1D95", pattern: "stripes" },
  { id: "w7", name: "Haldi Cotton Suit", line: "", price: 5300, body: "#EAB308", border: "#B91C1C", accent: "#166534", pattern: "checks" },
  { id: "w8", name: "Tota Cotton Suit", line: "", price: 5600, body: "#16A34A", border: "#DB2777", accent: "#14532D", pattern: "buti" },
  { id: "w9", name: "Magenta Leheriya Suit", line: "", price: 6750, body: "#C026D3", border: "#F59E0B", accent: "#4C1D95", pattern: "stripes" },
  { id: "w10", name: "Laal Cotton Suit", line: "", price: 6900, body: "#DC2626", border: "#F2C230", accent: "#7F1D1D", pattern: "zari" },
];

export const TICKER = [
  "Made to order in 7–12 days",
  "Custom sizing at no extra cost",
  "Free shipping across India",
  "Book a video styling call",
  "Try the Look — eight suits, styled head to toe",
  "Gota patti · Dabka · Chikankari · Phulkari",
  "Shaadi season edit is live",
  "Easy 7-day returns",
];
