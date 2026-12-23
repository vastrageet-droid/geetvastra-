/** Standard sizes and the body-measurement chart shown on every product page (inches). */
export const SIZES = ["XS", "S", "M", "L", "XL", "XXL", "3XL"] as const;

export const SIZE_CHART: { size: string; bust: number; waist: number; hip: number; shoulder: number; us: string; uk: string }[] = [
  { size: "XS", bust: 32, waist: 26, hip: 35, shoulder: 13.5, us: "2", uk: "6" },
  { size: "S", bust: 34, waist: 28, hip: 37, shoulder: 14, us: "4", uk: "8" },
  { size: "M", bust: 36, waist: 30, hip: 39, shoulder: 14.5, us: "6", uk: "10" },
  { size: "L", bust: 38, waist: 32, hip: 41, shoulder: 15, us: "8", uk: "12" },
  { size: "XL", bust: 40, waist: 34, hip: 43, shoulder: 15.5, us: "10", uk: "14" },
  { size: "XXL", bust: 42, waist: 36, hip: 45, shoulder: 16, us: "12", uk: "16" },
  { size: "3XL", bust: 44, waist: 38, hip: 47, shoulder: 16.5, us: "14", uk: "18" },
];

/** Fields of the custom-measurement form, in inches. */
export const MEASURES = [
  { key: "bust", label: "Bust", min: 26, max: 60, hint: "Around the fullest part" },
  { key: "waist", label: "Waist", min: 20, max: 56, hint: "Around the natural waist" },
  { key: "hip", label: "Hip", min: 28, max: 64, hint: "Around the fullest part" },
  { key: "shoulder", label: "Shoulder", min: 11, max: 22, hint: "Shoulder tip to tip" },
  { key: "kurta", label: "Kurta length", min: 24, max: 56, hint: "Shoulder to where it should end" },
  { key: "sleeve", label: "Sleeve length", min: 4, max: 26, hint: "Shoulder to sleeve end" },
  { key: "bottom", label: "Bottom length", min: 30, max: 46, hint: "Waist to ankle" },
  { key: "height", label: "Your height", min: 48, max: 78, hint: "In inches, e.g. 64 for 5'4\"" },
] as const;

export const SLEEVES = ["As shown", "Sleeveless", "Short", "Elbow", "3/4", "Full"] as const;

/**
 * The cart/order "variant" string for a sized piece, e.g. "Size M" or
 * "Custom · Bust 36 · Waist 30 · … · Sleeve 3/4 · Note: deeper back neck".
 * Readable as-is by the tailor on the admin order and the invoice.
 */
export function variantFor(size: string, m?: Record<string, number | string>, note?: string) {
  if (size !== "Custom") return `Size ${size}` + (note ? ` · Note: ${note}` : "");
  const parts = MEASURES.filter((f) => m?.[f.key]).map((f) => `${f.label} ${m![f.key]}"`);
  if (m?.sleeves && m.sleeves !== "As shown") parts.push(`Sleeves ${m.sleeves}`);
  return ["Custom", ...parts].join(" · ") + (note ? ` · Note: ${note}` : "");
}

/** Server check: is this variant valid for a product offering these sizes? */
export function validVariant(variant: string | null | undefined, sizes: string[], custom: boolean) {
  if (!sizes.length && !custom) return true;
  if (!variant) return false;
  if (variant.length > 400) return false;
  if (variant.startsWith("Custom")) return custom && /Bust \d/.test(variant);
  const m = /^Size (\S+)/.exec(variant);
  return !!m && sizes.includes(m[1]);
}
