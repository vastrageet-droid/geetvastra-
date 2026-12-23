"use client";

import Image from "next/image";
import { GarmentArt, ModelFigure } from "./art";
import { SKIN, type GarmentKind, type Pattern } from "../src/data";

export type ArtProduct = { slug: string; name: string; kind: string; pattern: string; colors: { body: string; border: string; accent: string }; images: string[] };

/* ------------------------------------------------------------------ */
/* Product visual: uploaded photo, else generated art                   */
/* ------------------------------------------------------------------ */
export function ProductArt({ p, index = 0, sizes = "300px", priority }: { p: ArtProduct; index?: number; sizes?: string; priority?: boolean }) {
  const img = p.images[index];
  if (img) return <Image src={img} alt={p.name} fill sizes={sizes} priority={priority} unoptimized={img.startsWith("/uploads/")} className="object-cover" />;
  const silk = { ...p.colors, pattern: p.pattern as Pattern };
  const skin = SKIN[p.slug.length % SKIN.length];
  if (p.kind === "jewellery") return <JewelArt color={p.colors.body} stone={p.colors.accent} slug={p.slug} />;
  return (
    <div className="absolute inset-0 flex items-end justify-center pt-4">
      {p.kind !== "dupatta" && index % 3 !== 2 ? (
        <ModelFigure silk={silk} skin={skin} cut={p.kind} flip={index % 2 === 1} className="h-[96%]" />
      ) : (
        <GarmentArt kind={p.kind as GarmentKind} silk={silk} className="mb-[6%] h-[86%]" />
      )}
    </div>
  );
}

function JewelArt({ color, stone, slug }: { color: string; stone: string; slug: string }) {
  const kind = slug.includes("jhumka") ? "jhumka" : slug.includes("bangle") ? "bangle" : slug.includes("belt") ? "belt" : "necklace";
  return (
    <svg viewBox="0 0 200 240" className="absolute inset-0 m-auto h-[70%] w-[70%]" aria-hidden>
      {kind === "necklace" && (
        <>
          <path d="M40 40 C50 150 150 150 160 40" stroke={color} strokeWidth="10" fill="none" />
          {[0, 1, 2, 3, 4, 5, 6].map((i) => {
            const t = i / 6;
            const x = 40 + 120 * t;
            const y = 40 + 4 * 82 * t * (1 - t) + 10;
            return <circle key={i} cx={x} cy={y} r="9" fill={color} stroke={stone} strokeWidth="3" />;
          })}
          <path d="M100 128 l18 30 -18 30 -18 -30z" fill={color} stroke={stone} strokeWidth="4" />
          <circle cx="100" cy="158" r="8" fill={stone} />
        </>
      )}
      {kind === "jhumka" &&
        [65, 135].map((x) => (
          <g key={x}>
            <circle cx={x} cy="50" r="14" fill={color} stroke={stone} strokeWidth="4" />
            <path d={`M${x - 30} 130 Q${x} 60 ${x + 30} 130z`} fill={color} />
            {[-24, -12, 0, 12, 24].map((d) => (
              <circle key={d} cx={x + d} cy="138" r="4" fill="#F5F0E6" />
            ))}
          </g>
        ))}
      {kind === "bangle" &&
        [0, 1].map((i) => <ellipse key={i} cx={85 + i * 30} cy={120} rx="55" ry="55" stroke={color} strokeWidth="14" fill="none" strokeDasharray={i ? "6 3" : undefined} />)}
      {kind === "belt" && (
        <>
          <path d="M10 120 Q100 90 190 120" stroke={color} strokeWidth="22" fill="none" />
          <circle cx="100" cy="106" r="30" fill={color} stroke={stone} strokeWidth="5" />
          <circle cx="100" cy="106" r="12" fill={stone} />
        </>
      )}
    </svg>
  );
}

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex" aria-label={`${value.toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 20 20" aria-hidden>
          <defs>
            <linearGradient id={`st${i}${Math.round(value * 10)}`}>
              <stop offset={`${Math.max(0, Math.min(1, value - i + 1)) * 100}%`} stopColor="#C49A55" />
              <stop offset="0" stopColor="#E7DDCF" />
            </linearGradient>
          </defs>
          <path d="M10 1.5l2.6 5.6 6.1.6-4.6 4.1 1.3 6-5.4-3.1-5.4 3.1 1.3-6L1.3 7.7l6.1-.6z" fill={`url(#st${i}${Math.round(value * 10)})`} />
        </svg>
      ))}
    </span>
  );
}
