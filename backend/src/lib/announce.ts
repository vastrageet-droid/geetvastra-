import type { Announcement } from "@gv/shared/home-types";
import type { HomeConfig } from "@gv/shared/home-types";
import { liveSale } from "./sales";

/** A live sale's banner (with countdown) wins over the everyday announcement. */
export async function getAnnouncement(home: HomeConfig): Promise<Announcement> {
  const sale = await liveSale();
  if (sale) return { text: sale.banner || `${sale.name}: ${sale.percent}% off`, href: "/sale", bg: "#5A1A2B", endsAt: sale.endsAt.toISOString() };
  const a = home.announcement;
  // the old default slate colour maps to the logo maroon
  const bg = !a.bg || a.bg.toUpperCase() === "#1F2937" ? "#3A0F1B" : a.bg;
  return a.enabled && a.text ? { text: a.text, href: a.href, bg } : null;
}
