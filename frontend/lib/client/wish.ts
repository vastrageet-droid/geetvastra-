"use client";

/** A guest's wishlist lives on the device until they log in; it is merged into the account on login. */
const KEY = "gv_wish";
const EVT = "gv-wish";

export function localWish(): number[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((n) => Number.isInteger(n)) : [];
  } catch {
    return [];
  }
}

export function toggleLocalWish(id: number): boolean {
  const cur = localWish();
  const saved = !cur.includes(id);
  localStorage.setItem(KEY, JSON.stringify(saved ? [...cur, id].slice(-100) : cur.filter((x) => x !== id)));
  window.dispatchEvent(new Event(EVT));
  return saved;
}

export const clearLocalWish = () => localStorage.removeItem(KEY);
export const onWishChange = (fn: () => void) => {
  window.addEventListener(EVT, fn);
  return () => window.removeEventListener(EVT, fn);
};

/* Recently viewed products (slugs, newest first). */
const RV = "gv_recent";
export function recentSlugs(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RV) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}
export function pushRecent(slug: string) {
  localStorage.setItem(RV, JSON.stringify([slug, ...recentSlugs().filter((s) => s !== slug)].slice(0, 12)));
}
