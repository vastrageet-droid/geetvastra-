/** Colour families for "Shop by colour". The family is read from the cloth colour saved on each product. */
export const COLOURS = [
  { key: "red", label: "Reds", dot: "#B3152B" },
  { key: "pink", label: "Pinks", dot: "#DB2777" },
  { key: "orange", label: "Oranges", dot: "#E2681D" },
  { key: "yellow", label: "Yellows", dot: "#EAB308" },
  { key: "green", label: "Greens", dot: "#2E7D32" },
  { key: "teal", label: "Teals", dot: "#0E7F8A" },
  { key: "blue", label: "Blues", dot: "#1E40AF" },
  { key: "purple", label: "Purples", dot: "#7B2FBE" },
  { key: "ivory", label: "Ivories", dot: "#F1E9DA" },
  { key: "grey", label: "Greys", dot: "#64748B" },
  { key: "black", label: "Blacks", dot: "#1C1917" },
] as const;
export type ColourKey = (typeof COLOURS)[number]["key"];

export function colourOf(hex: string): ColourKey {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const l = max - d / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  const h = d === 0 ? 0 : (60 * (max === r ? (g - b) / d : max === g ? (b - r) / d + 2 : (r - g) / d + 4) + 360) % 360;
  if (l < 0.13) return "black";
  if (l > 0.82 && (s < 0.15 || (h > 20 && h < 75))) return "ivory";
  if (s < 0.22) return "grey";
  if (h < 16 || h >= 343 || (h >= 330 && l < 0.35)) return "red";
  if (h < 40) return "orange";
  if (h < 65) return "yellow";
  if (h < 165) return "green";
  if (h < 200) return "teal";
  if (h < 255) return "blue";
  return h < 290 ? "purple" : "pink";
}
