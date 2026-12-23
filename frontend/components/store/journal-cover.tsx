"use client";

import { ModelFigure, Scene, hasPhoto } from "@/components/art";

const PALETTES = [
  { bg: "linear-gradient(135deg,#EEDDDB,#FDE68A)", silk: { body: "#5A1A2B", border: "#D4B06A", accent: "#7A1A3A", pattern: "buti" as const } },
  { bg: "linear-gradient(135deg,#DCFCE7,#FEF3C7)", silk: { body: "#166534", border: "#DC2626", accent: "#14532D", pattern: "temple" as const } },
  { bg: "linear-gradient(135deg,#FEE2E2,#FFEDD5)", silk: { body: "#8E1022", border: "#D4B06A", accent: "#3A0A12", pattern: "zari" as const } },
  { bg: "linear-gradient(135deg,#E0E7FF,#EEDDDB)", silk: { body: "#1E40AF", border: "#D4B06A", accent: "#0B1E5B", pattern: "checks" as const } },
];

/** A post's cover: its photo if it has one, else an illustrated figure on a soft gradient. */
export function JournalCover({ cover, title, i = 0, className = "" }: { cover: string; title: string; i?: number; className?: string }) {
  if (hasPhoto(cover)) return <Scene k={cover} alt={title} className={className} sizes="(max-width: 768px) 100vw, 33vw" />;
  const p = PALETTES[i % PALETTES.length];
  return (
    <div className={"relative grid place-items-end overflow-hidden " + className} style={{ background: p.bg }} aria-hidden>
      <ModelFigure silk={p.silk} className="h-[88%] w-auto" flip={i % 2 === 1} cut={i % 3 === 1 ? "sharara" : i % 3 === 2 ? "anarkali" : "suit"} />
    </div>
  );
}
