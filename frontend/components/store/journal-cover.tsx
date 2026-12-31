"use client";

import { hasPhoto, Scene } from "@/components/art";
import { Cloth } from "@gv/shared/ui/product-art";

const CLOTHS = [
  { body: "#7A1F35", border: "#E6CC93", pattern: "buti", kind: "suit" },
  { body: "#2F5D4A", border: "#E6CC93", pattern: "temple", kind: "anarkali" },
  { body: "#C9A24B", border: "#7A1F35", pattern: "zari", kind: "sharara" },
  { body: "#27406B", border: "#D9C08A", pattern: "checks", kind: "suit" },
];

/** A post's cover: its photo if it has one, else a hanging length of cloth. */
export function JournalCover({ cover, title, i = 0, className = "" }: { cover: string; title: string; i?: number; className?: string }) {
  const c = CLOTHS[i % CLOTHS.length];
  return <div className={"relative overflow-hidden bg-mist " + className}>{hasPhoto(cover) ? <Scene k={cover} alt={title} sizes="(max-width: 768px) 100vw, 33vw" /> : <Cloth {...c} accent={c.border} />}</div>;
}
