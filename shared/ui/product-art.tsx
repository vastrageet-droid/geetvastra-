"use client";

import { Photo } from "./photo";

export type ArtProduct = { slug: string; name: string; kind: string; pattern: string; colors: { body: string; border: string; accent: string }; images: string[] };

/* ------------------------------------------------------------------ */
/* Garment on a hanger: stands in for a photo until one is uploaded    */
/* Textures come from frontend/scripts/render-cloth.mjs                 */
/* ------------------------------------------------------------------ */
const WORKS = ["plain", "buti", "stripes", "checks", "temple", "zari"];
const CUT: Record<string, string> = { anarkali: "flare", sharara: "twin", palazzo: "twin", dupatta: "drape" };
/** Sold as a set, so shown with a dupatta over the shoulder. */
const SET = ["suit", "anarkali", "sharara", "palazzo"];

const lum = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
};
/** Thread colour that shows on the cloth: the product's border colour, or zari gold when that is too close. */
const thread = (body: string, border: string) => (Math.abs(lum(body) - lum(border)) > 0.18 ? border : lum(body) > 0.6 ? "#A97F35" : "#E6CC93");

/** `fill` stretches the garment to its box, so a narrow box shows it edge-on and a wide one turned to you. */
export function Cloth({ body, border, accent, pattern = "plain", kind = "suit", fill = false, className = "" }: { body: string; border: string; accent?: string; pattern?: string; kind?: string; fill?: boolean; className?: string }) {
  const cut = CUT[kind] ?? "straight";
  const work = WORKS.includes(pattern) ? pattern : "plain";
  const size = fill ? "100% 100%" : "contain";
  const image = (file: string) => ({ backgroundImage: `url(/cloth/${file}.webp)`, backgroundSize: size, backgroundPosition: "50% 50%", backgroundRepeat: "no-repeat" });
  const mask = (file: string) => ({ WebkitMaskImage: `url(/cloth/${file}.webp)`, maskImage: `url(/cloth/${file}.webp)`, WebkitMaskSize: size, maskSize: size, WebkitMaskPosition: "50% 50%", maskPosition: "50% 50%", WebkitMaskRepeat: "no-repeat", maskRepeat: "no-repeat" });
  const layer = (shape: string, stitch: string, colour: string) => (
    <span className="absolute inset-0" style={{ isolation: "isolate" }}>
      <span className="absolute inset-0" style={{ background: colour, ...mask(shape) }} />
      <span className="absolute inset-0" style={{ background: thread(colour, border), ...mask(stitch) }} />
      <span className="absolute inset-0" style={{ ...image(shape), mixBlendMode: "hard-light" }} />
    </span>
  );
  return (
    <span aria-hidden className={"absolute inset-0 block " + className}>
      {cut !== "drape" && <span className="absolute inset-0" style={image("hanger")} />}
      {layer(cut, `${cut}-${work}`, body)}
      {SET.includes(kind) && accent && layer("dupatta", "dupatta-work", accent)}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Product visual: uploaded photo, else its cloth                       */
/* ------------------------------------------------------------------ */
export function ProductArt({ p, index = 0, sizes = "300px", priority }: { p: ArtProduct; index?: number; sizes?: string; priority?: boolean }) {
  const img = p.images[index];
  if (img) return <Photo src={img} alt={p.name} fill sizes={sizes} priority={priority} unoptimized={img.startsWith("/uploads/")} className="object-cover" />;
  if (p.kind === "jewellery") return <JewelArt slug={p.slug} metal={p.colors.body} stone={p.colors.accent} />;
  // second and third views move in on the embroidered hem and the body of the cloth
  const view = [undefined, { transform: "scale(2.4)", transformOrigin: "46% 14%" }, { transform: "scale(2.6)", transformOrigin: "42% 88%" }][index % 3];
  return (
    <span role="img" aria-label={`${p.name}, fabric and work`} className="absolute inset-0 block overflow-hidden">
      <span className="absolute inset-[5%] block" style={view}>
        <Cloth body={p.colors.body} border={p.colors.border} accent={p.colors.accent} pattern={p.pattern} kind={p.kind} />
      </span>
    </span>
  );
}

/** Accessories without a photo: a fine line drawing in the piece's own metal and stone. */
function JewelArt({ slug, metal, stone }: { slug: string; metal: string; stone: string }) {
  const line = lum(metal) > 0.62 ? "#A97F35" : metal;
  const kind = slug.includes("jhumka") || slug.includes("earring") ? "jhumka" : slug.includes("kada") || slug.includes("bangle") ? "bangle" : slug.includes("potli") ? "potli" : slug.includes("tikka") ? "tikka" : "necklace";
  const bead = (x: number, y: number, r = 3) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={stone} stroke={line} strokeWidth="1" />;
  return (
    <svg viewBox="0 0 200 260" className="absolute inset-0 m-auto h-[62%] w-[62%]" fill="none" stroke={line} strokeWidth="1.5" strokeLinecap="round" aria-hidden>
      {kind === "jhumka" &&
        [58, 142].map((x) => (
          <g key={x}>
            <path d={`M${x} 40v14`} />
            <circle cx={x} cy="68" r="13" />
            {Array.from({ length: 8 }, (_, i) => bead(Math.round(x + 13 * Math.cos((i * Math.PI) / 4)), Math.round(68 + 13 * Math.sin((i * Math.PI) / 4)), 2.5))}
            <circle cx={x} cy="68" r="5" fill={stone} />
            <path d={`M${x} 82v10M${x - 30} 138c2-30 14-46 30-46s28 16 30 46zM${x - 27} 124h54M${x - 20} 108h40`} />
            {[-26, -13, 0, 13, 26].map((d) => bead(x + d, 146))}
            {[-26, -13, 0, 13, 26].map((d) => (
              <path key={d} d={`M${x + d} 150v8`} />
            ))}
          </g>
        ))}
      {kind === "bangle" &&
        [0, 1].map((i) => (
          <g key={i} transform={`translate(${i * 22} ${i * 34})`}>
            <ellipse cx="88" cy="106" rx="62" ry="50" />
            <ellipse cx="88" cy="106" rx="52" ry="41" />
            {Array.from({ length: 18 }, (_, k) => bead(Math.round(88 + 57 * Math.cos((k * Math.PI) / 9)), Math.round(106 + 45.5 * Math.sin((k * Math.PI) / 9)), 2.2))}
          </g>
        ))}
      {kind === "potli" && (
        <>
          <path d="M70 100c-44 34-46 112 30 112s74-78 30-112zM66 92c20 12 48 12 68 0l-6 14c-18 8-38 8-56 0zM72 92c4-60 52-60 56 0" />
          {[0, 1, 2].flatMap((r) => [-1.5, -0.5, 0.5, 1.5].map((c) => bead(100 + c * (22 + r * 4), 134 + r * 24, 3)))}
        </>
      )}
      {kind === "tikka" && (
        <>
          <path d="M100 20v110" strokeDasharray="1 6" />
          <circle cx="100" cy="150" r="20" />
          <circle cx="100" cy="150" r="9" fill={stone} />
          {Array.from({ length: 10 }, (_, i) => bead(Math.round(100 + 20 * Math.cos((i * Math.PI) / 5)), Math.round(150 + 20 * Math.sin((i * Math.PI) / 5)), 2.6))}
          <path d="M84 178c4 14 28 14 32 0M100 190v12" />
          {bead(100, 208, 5)}
        </>
      )}
      {kind === "necklace" && (
        <>
          <path d="M38 40c6 118 118 118 124 0M48 40c6 98 98 98 104 0" />
          {Array.from({ length: 9 }, (_, i) => {
            const t = (i + 1) / 10;
            return bead(Math.round(38 + 124 * t), Math.round(40 + 354 * t * (1 - t)), 4);
          })}
          <path d="M100 134l12 20-12 20-12-20z" fill={stone} />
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
              <stop offset={`${Math.max(0, Math.min(1, value - i + 1)) * 100}%`} stopColor="#5A1A2B" />
              <stop offset="0" stopColor="#DDD6D8" />
            </linearGradient>
          </defs>
          <path d="M10 1.5l2.6 5.6 6.1.6-4.6 4.1 1.3 6-5.4-3.1-5.4 3.1 1.3-6L1.3 7.7l6.1-.6z" fill={`url(#st${i}${Math.round(value * 10)})`} />
        </svg>
      ))}
    </span>
  );
}
