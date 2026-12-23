"use client";

import Image from "next/image";
import { useId } from "react";
import type { GarmentKind, Pattern } from "../src/data";
import { IMG } from "../src/images";

/** A photo source: a key in the /public/images manifest, or a direct URL (admin upload / product photo). */
const src = (k?: string) => (!k ? undefined : k.startsWith("/") || k.startsWith("https://") ? k : IMG[k]);
const local = (u: string) => u.startsWith("/uploads/");

/** True when a real photo exists for this key or URL. */
export const hasPhoto = (k?: string) => !!src(k);

/** Full-bleed photo (object-cover) when one exists for `k`, else the fallback children. */
export function Scene({ k, alt, children, className = "", priority, sizes = "(max-width: 768px) 100vw, 50vw" }: { k: string; alt: string; children?: React.ReactNode; className?: string; priority?: boolean; sizes?: string }) {
  const u = src(k);
  if (!u) return <>{children}</>;
  return <Image src={u} alt={alt} fill priority={priority} sizes={sizes} unoptimized={local(u)} className={"object-cover " + className} />;
}

/** Cut-out photo (transparent PNG) sized like the SVG figure it replaces. */
function Cutout({ k, className }: { k: string; className?: string }) {
  const u = src(k)!;
  return <Image src={u} alt="" width={800} height={1200} sizes="400px" unoptimized={local(u)} className={"w-auto object-contain object-bottom " + (className ?? "")} draggable={false} />;
}

type Colors = { body: string; border: string; accent?: string; pattern: Pattern };

/** SVG <pattern> overlay for a silk. Returns [defs, fillUrl]. */
function usePattern({ body, border, accent, pattern }: Colors) {
  const raw = useId().replace(/:/g, "");
  const id = "p" + raw;
  const a = accent ?? border;
  let inner: React.ReactNode = null;
  switch (pattern) {
    case "checks":
      inner = (
        <>
          <rect width="28" height="28" fill={body} />
          <rect width="28" height="7" fill={a} opacity="0.55" />
          <rect width="7" height="28" fill={a} opacity="0.55" />
          <rect x="14" width="2" height="28" fill={border} opacity="0.8" />
          <rect y="14" width="28" height="2" fill={border} opacity="0.8" />
        </>
      );
      break;
    case "buti":
      inner = (
        <>
          <rect width="24" height="24" fill={body} />
          <circle cx="6" cy="6" r="2.2" fill={border} />
          <circle cx="18" cy="18" r="2.2" fill={border} />
          <path d="M18 3 l2 3 -2 3 -2 -3z" fill={border} opacity="0.7" />
        </>
      );
      break;
    case "stripes":
      inner = (
        <>
          <rect width="16" height="16" fill={body} />
          <rect width="3" height="16" fill={a} opacity="0.45" />
          <rect x="9" width="1.5" height="16" fill={border} opacity="0.7" />
        </>
      );
      break;
    case "temple":
      inner = (
        <>
          <rect width="30" height="30" fill={body} />
          <path d="M15 8 l5 8 h-10z" fill={border} opacity="0.55" />
          <circle cx="3" cy="26" r="1.4" fill={border} opacity="0.8" />
          <circle cx="27" cy="26" r="1.4" fill={border} opacity="0.8" />
        </>
      );
      break;
    case "zari":
      inner = (
        <>
          <rect width="26" height="26" fill={body} />
          <path d="M13 4 c4 4 4 8 0 10 c-4 -2 -4 -6 0 -10z" fill={border} opacity="0.75" />
          <circle cx="4" cy="20" r="1.6" fill={border} />
          <circle cx="22" cy="20" r="1.6" fill={border} />
        </>
      );
      break;
    default:
      inner = <rect width="20" height="20" fill={body} />;
  }
  const size = pattern === "checks" ? 28 : pattern === "temple" ? 30 : pattern === "zari" ? 26 : pattern === "stripes" ? 16 : pattern === "buti" ? 24 : 20;
  const defs = (
    <pattern id={id} width={size} height={size} patternUnits="userSpaceOnUse">
      {inner}
    </pattern>
  );
  return { defs, fill: `url(#${id})`, id };
}

/** Temple-border band: row of triangles. */
function TempleBand({ x, y, w, h, color, base }: { x: number; y: number; w: number; h: number; color: string; base: string }) {
  const n = Math.max(3, Math.round(w / 14));
  const tw = w / n;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={base} />
      {Array.from({ length: n }).map((_, i) => (
        <path key={i} d={`M${x + i * tw} ${y + h * 0.35} l${tw / 2} -${h * 0.3} l${tw / 2} ${h * 0.3}z`} fill={color} />
      ))}
      <rect x={x} y={y + h * 0.42} width={w} height={h * 0.12} fill={color} />
      <rect x={x} y={y + h * 0.7} width={w} height={h * 0.1} fill={color} opacity="0.8" />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Stylised model wearing a salwar suit (cut decides the silhouette)    */
/* ------------------------------------------------------------------ */
export function ModelFigure({
  silk,
  blouse,
  skin = "#C68B65",
  flip = false,
  className,
  sway = false,
  photo,
  cut = "suit",
}: {
  silk: Colors;
  /** dupatta colour (defaults to the accent) */
  blouse?: string;
  skin?: string;
  flip?: boolean;
  className?: string;
  sway?: boolean;
  /** key of a transparent cut-out photo in /public/images */
  photo?: string;
  cut?: string;
}) {
  const p = usePattern(silk);
  const dup = blouse ?? silk.accent ?? silk.border;
  const bottom = silk.pattern === "plain" ? mix(silk.body, "#ffffff") : silk.body;
  const hair = "#1A1110";
  if (hasPhoto(photo)) return <Cutout k={photo!} className={className} />;
  const anarkali = cut === "anarkali";
  const hem = cut === "coord" ? 270 : anarkali ? 470 : 332;
  const kurta = anarkali
    ? "M70 118 C82 108 118 108 130 118 L134 160 L124 196 C150 300 168 400 172 470 L28 470 C32 400 50 300 76 196 L66 160z"
    : `M70 118 C82 108 118 108 130 118 L134 160 L126 200 C134 240 140 ${hem - 40} 142 ${hem} L58 ${hem} C60 ${hem - 40} 66 240 74 200 L66 160z`;
  return (
    <svg viewBox="0 0 200 520" className={className} aria-hidden>
      <defs>
        {p.defs}
        <linearGradient id={p.id + "sh"} x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.28" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0.1" />
          <stop offset="1" stopColor="#000" stopOpacity="0.3" />
        </linearGradient>
      </defs>
      <g transform={flip ? "translate(200 0) scale(-1 1)" : undefined}>
        <ellipse cx="100" cy="512" rx="62" ry="6" fill="#000" opacity="0.12" />
        {/* hair back + plait */}
        <ellipse cx="100" cy="62" rx="27" ry="32" fill={hair} />
        <path d="M80 70 C72 120 76 170 86 210 L96 208 L92 90z" fill={hair} />
        <rect x="92" y="88" width="16" height="22" rx="5" fill={skin} />
        {/* arms */}
        <path d="M66 128 C56 170 54 205 62 240 L72 238 C68 205 72 170 80 140z" fill={skin} />
        <path d="M134 128 C146 165 150 200 140 236 L130 232 C136 200 132 168 122 140z" fill={skin} />
        <rect x="58" y="222" width="15" height="5" rx="2" fill="#B8924A" />
        <rect x="58" y="229" width="15" height="4" rx="2" fill={silk.border} />
        <rect x="131" y="218" width="14" height="5" rx="2" fill="#B8924A" />
        {/* bottoms */}
        {cut === "sharara" ? (
          <g>
            <path d="M68 320 L100 320 L98 506 L40 506 C46 440 56 380 68 320z" fill={bottom} />
            <path d="M100 320 L132 320 C144 380 154 440 160 506 L102 506z" fill={bottom} />
            <path d="M42 492 L98 492 L98 506 L40 506z M102 492 L158 492 L160 506 L102 506z" fill={silk.border} />
            <path d="M68 320 L132 320 L160 506 L40 506z" fill={`url(#${p.id}sh)`} />
          </g>
        ) : cut === "palazzo" || cut === "coord" ? (
          <g>
            <path d="M66 260 L134 260 L148 506 L104 506 L100 380 L96 506 L52 506z" fill={cut === "coord" ? p.fill : bottom} />
            <path d="M66 260 L134 260 L148 506 L52 506z" fill={`url(#${p.id}sh)`} />
          </g>
        ) : anarkali ? (
          <path d="M86 466 L114 466 L112 502 L88 502z" fill={bottom} />
        ) : (
          <g>
            <path d="M70 320 L130 320 C142 400 138 460 126 494 L106 494 L101 360 L99 360 L94 494 L74 494 C62 460 58 400 70 320z" fill={bottom} />
            <path d="M70 320 L130 320 C142 400 138 460 126 494 L74 494 C62 460 58 400 70 320z" fill={`url(#${p.id}sh)`} />
            <path d="M74 486 L94 486 L94 498 L76 498z M106 486 L126 486 L124 498 L106 498z" fill={silk.border} />
          </g>
        )}
        {/* juttis */}
        <ellipse cx="88" cy="506" rx="10" ry="4" fill="#7F5F26" />
        <ellipse cx="114" cy="506" rx="10" ry="4" fill="#7F5F26" />
        {/* kurta */}
        <path d={kurta} fill={p.fill} />
        <path d={kurta} fill={`url(#${p.id}sh)`} />
        {anarkali &&
          [0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M${84 + i * 6.5} 200 L${44 + i * 22} 468`} stroke="#000" strokeOpacity="0.12" strokeWidth="1.5" />)}
        <path d={anarkali ? "M30 456 L170 456 L172 470 L28 470z" : `M59 ${hem - 14} L141 ${hem - 14} L142 ${hem} L58 ${hem}z`} fill={silk.border} />
        {/* yoke embroidery + neckline */}
        <path d="M84 112 C88 140 112 140 116 112" stroke={silk.border} strokeWidth="5" fill="none" />
        <path d="M92 112 L100 128 L108 112z" fill={skin} />
        {/* sleeves */}
        <path d="M70 118 L60 140 L56 206 L70 208 L76 160z" fill={p.fill} />
        <path d="M130 118 L140 140 L144 206 L130 208 L124 160z" fill={p.fill} />
        <path d="M56 200 L70 202 L70 208 L56 206z M144 200 L130 202 L130 208 L144 206z" fill={silk.border} />
        {/* dupatta: front swag + fall from the right shoulder */}
        <g className={sway ? "pallu-sway" : undefined} style={{ transformOrigin: "130px 115px" }}>
          <path d="M72 124 C90 158 114 160 132 118 L140 126 C118 176 86 172 68 136z" fill={dup} opacity="0.92" />
          <path d="M128 112 L148 120 C152 200 156 300 152 400 L130 402 C132 300 130 210 124 150z" fill={dup} opacity="0.95" />
          <path d="M148 120 C152 200 156 300 152 400 L146 400 C150 300 146 200 142 122z" fill={silk.border} />
          <path d="M130 396 L152 396 L152 402 L130 402z" fill={silk.border} />
          {[132, 138, 144, 150].map((x) => (
            <line key={x} x1={x} y1="402" x2={x} y2="413" stroke={silk.border} strokeWidth="2" />
          ))}
        </g>
        {/* head */}
        <ellipse cx="100" cy="64" rx="21" ry="26" fill={skin} />
        <path d="M78 58 C80 36 120 34 122 58 C114 44 88 44 78 58z" fill={hair} />
        <path d="M100 38 L100 46" stroke="#B8924A" strokeWidth="1.5" />
        <circle cx="100" cy="48" r="3" fill="#B8924A" />
        <circle cx="79" cy="74" r="3.5" fill="#B8924A" />
        <circle cx="121" cy="74" r="3.5" fill="#B8924A" />
        <path d="M76 77 l3 7 3 -7z M118 77 l3 7 3 -7z" fill="#B8924A" />
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Garment on a hanger (for The Rack)                                   */
/* ------------------------------------------------------------------ */
export function GarmentArt({ kind, silk, className, photo }: { kind: GarmentKind | string; silk: Colors; className?: string; photo?: string }) {
  const p = usePattern(silk);
  if (hasPhoto(photo)) return <Cutout k={photo!} className={className} />;
  const shade = p.id + "g";
  const dup = silk.accent ?? silk.border;
  const bottom = silk.pattern === "plain" ? mix(silk.body, "#ffffff") : silk.body;
  const Hanger = (
    <g>
      <path d="M100 6 c-8 0 -10 10 -3 13 l3 2 v6" stroke="#6B4F3A" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M100 27 L34 58 Q30 62 36 63 L164 63 Q170 62 166 58z" fill="#B88A5A" stroke="#8B6340" strokeWidth="2" />
    </g>
  );
  const hem = kind === "coord" ? 200 : kind === "kurta" ? 300 : 262;
  const kurta = `M58 60 L142 60 L172 112 L158 150 L146 132 L150 ${hem} L50 ${hem} L54 132 L42 150 L28 112z`;
  return (
    <svg viewBox="0 0 200 330" className={className} aria-hidden>
      <defs>
        {p.defs}
        <linearGradient id={shade} x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.25" />
          <stop offset="0.3" stopColor="#fff" stopOpacity="0.12" />
          <stop offset="0.6" stopColor="#000" stopOpacity="0.05" />
          <stop offset="1" stopColor="#000" stopOpacity="0.3" />
        </linearGradient>
      </defs>
      {kind === "dupatta" ? (
        <g>
          <path d="M46 58 L154 58 L160 318 L40 318z" fill={p.fill} />
          {[70, 92, 112, 132].map((x, i) => (
            <path key={x} d={`M${x} 60 L${x + (i - 1.5) * 4} 318`} stroke="#000" strokeOpacity="0.12" strokeWidth="5" />
          ))}
          <path d="M46 58 L154 58 L160 318 L40 318z" fill={`url(#${shade})`} />
          <path d="M46 58 L56 58 L52 318 L40 318z M144 58 L154 58 L160 318 L148 318z" fill={silk.border} />
          <TempleBand x={40} y={286} w={120} h={32} color={silk.border} base={silk.accent ?? silk.body} />
        </g>
      ) : kind === "anarkali" ? (
        <g>
          <path d="M66 60 L134 60 L140 130 L60 130z" fill={p.fill} />
          <path d="M60 130 L140 130 C168 210 184 280 188 318 L12 318 C16 280 32 210 60 130z" fill={p.fill} />
          <path d="M60 130 L140 130 C168 210 184 280 188 318 L12 318 C16 280 32 210 60 130z" fill={`url(#${shade})`} />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <path key={i} d={`M${80 + i * 8} 132 L${30 + i * 28} 318`} stroke="#000" strokeOpacity="0.12" strokeWidth="2" />
          ))}
          <path d="M14 302 L186 302 L188 318 L12 318z M60 124 L140 124 L140 132 L60 132z" fill={silk.border} />
          <path d="M80 60 C88 84 112 84 120 60" fill="#f3efe9" />
        </g>
      ) : (
        <g>
          {/* bottoms peeking out under the kurta */}
          {kind === "sharara" ? (
            <path d="M62 240 L98 240 L92 320 L36 320z M102 240 L138 240 L164 320 L108 320z" fill={bottom} />
          ) : kind === "palazzo" || kind === "coord" ? (
            <path d="M58 190 L98 190 L96 320 L50 320z M102 190 L142 190 L150 320 L104 320z" fill={kind === "coord" ? p.fill : bottom} />
          ) : kind === "suit" ? (
            <path d="M64 240 L98 240 L94 320 L70 320z M102 240 L136 240 L130 320 L106 320z" fill={bottom} />
          ) : null}
          {(kind === "sharara" || kind === "suit") && <path d="M36 312 L92 312 L92 320 L36 320z M108 312 L164 312 L164 320 L108 320z" fill={silk.border} opacity={kind === "suit" ? 0 : 1} />}
          <path d={kurta} fill={p.fill} />
          <path d={kurta} fill={`url(#${shade})`} />
          <path d={`M51 ${hem - 12} L149 ${hem - 12} L150 ${hem} L50 ${hem}z`} fill={silk.border} />
          <path d="M80 60 C88 84 112 84 120 60" fill="#f3efe9" />
          <path d="M78 62 C86 100 114 100 122 62" stroke={silk.border} strokeWidth="4" fill="none" />
          <path d="M42 150 L158 150" stroke="none" />
          <path d="M44 142 L56 148 M156 142 L144 148" stroke={silk.border} strokeWidth="5" />
          {kind !== "kurta" && kind !== "coord" && (
            <g opacity="0.9">
              <path d="M128 58 L148 58 C150 150 146 240 140 318 L122 318 C128 240 130 150 128 58z" fill={dup} />
              <path d="M144 58 L148 58 C150 150 146 240 140 318 L136 318 C142 240 146 150 144 58z" fill={silk.border} />
            </g>
          )}
        </g>
      )}
      {Hanger}
    </svg>
  );
}

/** Small folded-fabric tile used on the hero shelves. */
export function FoldTile({ body, border }: { body: string; border: string }) {
  return (
    <div className="relative h-full w-full overflow-hidden rounded-[2px]" style={{ background: body }}>
      <div className="absolute inset-x-0 bottom-0 h-[22%]" style={{ background: border }} />
      <div className="absolute inset-x-0 top-[38%] h-px bg-black/20" />
      <div className="absolute inset-0 bg-gradient-to-b from-white/15 to-black/20" />
    </div>
  );
}

/**
 * The GeetVastra logo from public/brand (cut from public/logo). `light` = for dark backgrounds (cream + gold),
 * otherwise wine + antique gold for light backgrounds. "row" for headers, "stack" for footer and intro.
 */
export function Logo({ className = "", light = true, variant = "row" }: { className?: string; light?: boolean; variant?: "row" | "stack" }) {
  const tone = light ? "dark" : "light";
  if (variant === "stack")
    return (
      <Image src={`/brand/logo-stack-${tone}.png`} width={619} height={399} alt="गीत वस्त्र · GeetVastra" className={"h-auto w-[200px] " + className} />
    );
  return (
    <span className={"flex items-center gap-2 leading-none sm:gap-2.5 " + className}>
      <Image src={`/brand/mark-${tone}.png`} width={198} height={198} alt="" priority className="h-8 w-8 sm:h-9 sm:w-9" />
      <Image src={`/brand/wordmark-${tone}.png`} width={619} height={167} alt="गीत वस्त्र" priority className="h-[22px] w-auto sm:h-7" />
      <span className="sr-only">GeetVastra</span>
    </span>
  );
}

/** Round swatch with the silk's pattern. */
export function Swatch({ silk, size = 44 }: { silk: Colors; size?: number }) {
  const p = usePattern(silk);
  return (
    <svg viewBox="0 0 44 44" width={size} height={size} aria-hidden>
      <defs>
        {p.defs}
        <radialGradient id={p.id + "r"} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#fff" stopOpacity="0.45" />
          <stop offset="0.6" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.25" />
        </radialGradient>
      </defs>
      <circle cx="22" cy="22" r="21" fill={p.fill} />
      <path d="M1 28 A21 21 0 0 0 43 28 L43 30 A21 21 0 0 1 1 30z" fill={silk.border} />
      <circle cx="22" cy="22" r="21" fill={`url(#${p.id}r)`} />
    </svg>
  );
}

function mix(a: string, b: string) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = (((pa >> 16) & 255) + ((pb >> 16) & 255)) >> 1;
  const g = (((pa >> 8) & 255) + ((pb >> 8) & 255)) >> 1;
  const bl = ((pa & 255) + (pb & 255)) >> 1;
  return "#" + ((r << 16) | (g << 8) | bl).toString(16).padStart(6, "0");
}
