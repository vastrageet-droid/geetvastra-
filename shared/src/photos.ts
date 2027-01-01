/** Real model photos used until the admin uploads their own. Sources: frontend/scripts/stock-photos.md */
const at = (name: string) => `/images/people/${name}.webp`;

/** Tile for each category (portrait 4:5). */
export const STYLE_PHOTOS: Record<string, string> = {
  "salwar-suits": at("tile-salwar"),
  "sharara-gharara": at("tile-sharara"),
  anarkalis: at("tile-anarkali"),
  "palazzo-sets": at("tile-palazzo"),
  "shaadi-edit": at("tile-shaadi"),
  "kurtas-coords": at("tile-kurta"),
  dupattas: at("tile-dupatta"),
  accessories: at("tile-jewellery"),
};

/** Banner at the top of each category (landscape). */
export const STYLE_BANNERS: Record<string, string> = {
  "salwar-suits": at("w-orange"),
  "sharara-gharara": at("w-green"),
  anarkalis: at("w-tan"),
  "palazzo-sets": at("w-friends"),
  "shaadi-edit": at("day-wedding"),
  "kurtas-coords": at("w-laugh"),
  dupattas: at("w-maroon"),
  accessories: at("w-jewel"),
};

export const OCCASION_PHOTOS: Record<string, string> = {
  Everyday: at("day-everyday"),
  Festive: at("day-festive"),
  Party: at("day-party"),
  Wedding: at("day-wedding"),
  Haldi: at("w-tan"),
  Mehendi: at("w-green"),
  Sangeet: at("w-dance"),
  Reception: at("w-evening"),
};

/** Banner of the shop page when it is narrowed to one occasion (landscape). */
export const OCCASION_BANNERS: Record<string, string> = {
  Everyday: at("w-blue"),
  Festive: at("w-mustard"),
  Party: at("w-dance"),
  Wedding: at("day-wedding"),
  Haldi: at("w-tan"),
  Mehendi: at("w-green"),
  Sangeet: at("w-orange"),
  Reception: at("w-maroon"),
};

/**
 * The colour of the wall behind the model, so the page around the photo can carry on in the same colour,
 * and where she stands (percent from the left), so narrow screens keep her in view.
 */
const WALLS: Record<string, { tone: string; x: number }> = {
  [at("w-yellow")]: { tone: "#dedad6", x: 62 },
  [at("w-mustard")]: { tone: "#cfa51f", x: 45 },
  [at("w-tan")]: { tone: "#b3865f", x: 48 },
  [at("w-green")]: { tone: "#fbf2ec", x: 50 },
  [at("w-orange")]: { tone: "#121212", x: 52 },
  [at("w-dance")]: { tone: "#0d0101", x: 53 },
  [at("w-maroon")]: { tone: "#765b54", x: 68 },
  [at("w-blue")]: { tone: "#0a2b3e", x: 32 },
  [at("w-friends")]: { tone: "#d5d8d8", x: 52 },
  [at("w-laugh")]: { tone: "#d9dbee", x: 42 },
  [at("w-jewel")]: { tone: "#93836f", x: 50 },
};
export type Wall = { tone: string; x: number; blend: boolean; dark: boolean };
/** Photos we know nothing about (admin uploads) sit on plain mist with a clean edge. */
export function wallOf(image: string): Wall {
  const w = WALLS[image];
  if (!w) return { tone: "#f1f2f0", x: 50, blend: false, dark: false };
  const n = parseInt(w.tone.slice(1), 16);
  return { ...w, blend: true, dark: 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) < 128 };
}
