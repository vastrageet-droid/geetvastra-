/** Spend-more-save-more tiers and loyalty rules. Stored in settings; these are the defaults. */
export type Tier = { min: number; off: number };
export type TierSettings = { enabled: boolean; tiers: Tier[] };
export type LoyaltySettings = {
  enabled: boolean;
  /** points earned per ₹100 of the paid amount, credited on delivery */
  earnPer100: number;
  /** one-time bonus for a new account */
  welcome: number;
  /** points can pay at most this % of the order value (after discounts) */
  redeemCapPercent: number;
  /** smallest redemption allowed */
  minRedeem: number;
};

export const DEFAULT_TIERS: TierSettings = {
  enabled: true,
  tiers: [
    { min: 28000, off: 2200 },
    { min: 45000, off: 3600 },
    { min: 75000, off: 7000 },
    { min: 120000, off: 10000 },
    { min: 175000, off: 12000 },
  ],
};

export const DEFAULT_LOYALTY: LoyaltySettings = { enabled: true, earnPer100: 1, welcome: 250, redeemCapPercent: 20, minRedeem: 100 };

/** The best tier for this subtotal, and the next one to aim for. */
export function tierFor(subtotal: number, t: TierSettings) {
  if (!t.enabled) return { off: 0, next: null as Tier | null };
  const sorted = [...t.tiers].filter((x) => x.min > 0 && x.off > 0).sort((a, b) => a.min - b.min);
  let off = 0;
  for (const x of sorted) if (subtotal >= x.min) off = Math.max(off, x.off);
  const next = sorted.find((x) => subtotal < x.min && x.off > off) ?? null;
  return { off, next };
}

export const pointsFor = (paid: number, l: LoyaltySettings) => (l.enabled ? Math.floor(paid / 100) * l.earnPer100 : 0);

/** Gift-card codes: GV-XXXX-XXXX without look-alike characters. */
export function giftCode() {
  const A = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  // Web Crypto works in Node and the browser; rejection sampling keeps every character equally likely
  const pick = () => {
    const b = new Uint8Array(1);
    do crypto.getRandomValues(b);
    while (b[0] >= 256 - (256 % A.length));
    return A[b[0] % A.length];
  };
  return `GV-${Array.from({ length: 4 }, pick).join("")}-${Array.from({ length: 4 }, pick).join("")}`;
}
export const GIFT_AMOUNTS = [2000, 5000, 10000, 25000];
