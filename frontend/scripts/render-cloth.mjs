// Renders the garments shown for products that have no photo yet (public/cloth/*.webp).
//   node scripts/render-cloth.mjs      (from frontend/; only needed after changing this file)
//
// Per cut (straight, flare, twin, drape): <cut>.webp = grey shading with the garment's outline as alpha.
// Per cut and work: <cut>-<work>.webp = the embroidery, white with alpha, tinted in CSS.
// dupatta.webp / dupatta-work.webp hang over one shoulder in the product's second colour; hanger.webp goes behind.
// shared/ui/product-art.tsx stacks them over the product's own colours.
import { mkdirSync } from "node:fs";
import sharp from "sharp";

const W = 720;
const H = 960;
const OUT = "public/cloth";
mkdirSync(OUT, { recursive: true });

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const hash = (x, y) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
const noise = (x, y) => {
  const xi = Math.floor(x), yi = Math.floor(y);
  const u = smooth(0, 1, x - xi), v = smooth(0, 1, y - yi);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};

/* ---- embroidery, in cloth units: u across, v down from the hem (both in px of flat cloth) ---- */
const disc = (x, y, r) => smooth(r + 0.9, r - 0.9, Math.hypot(x, y));
function flower(x, y, r) {
  const a = Math.atan2(y, x), d = Math.hypot(x, y);
  const petal = r * (0.62 + 0.38 * Math.cos(a * 6));
  return Math.max(smooth(petal + 1, petal - 1, d) * (d > r * 0.24 ? 1 : 0), disc(x, y, r * 0.15));
}
/** A small paisley-like sprig on a stem. */
function sprig(x, y, k = 1) {
  let m = flower(x, y + 5 * k, 7.5 * k);
  m = Math.max(m, smooth(1.4, 0.4, Math.abs(x - Math.sin(y * 0.2) * 1.2)) * (y > 0 && y < 15 * k ? 1 : 0));
  for (const sgn of [-1, 1]) {
    const lx = (x * sgn - 5 * k) * 0.8 -(y - 9 * k) * 0.6 + 0, ly = (x * sgn - 5 * k) * 0.6 + (y - 9 * k) * 0.8;
    m = Math.max(m, smooth(1.15, 0.85, Math.hypot(lx / (2.2 * k), ly / (5 * k))));
  }
  return m;
}
const cell = (v, s) => v - Math.round(v / s) * s;
const line = (v, w) => smooth(w + 0.8, w - 0.8, Math.abs(v));

function band(u, v, size) {
  // v is measured up from the hem
  let m = Math.max(line(v - 5, 2.6), line(v - 13, 1), line(v - size, 1.4), line(v - size - 7, 0.8));
  const mid = (13 + size) / 2, k = (size - 20) / 34;
  if (v > 14 && v < size) {
    m = Math.max(m, flower(cell(u, 46 * k + 8), v - mid, 12 * k));
    const uu = cell(u + 23 * k + 4, 46 * k + 8);
    m = Math.max(m, Math.abs(uu) + Math.abs(v - mid) < 7 * k ? 1 : 0);
    m = Math.max(m, line(v - mid - Math.sin((u / (46 * k + 8)) * Math.PI * 2) * 13 * k, 0.9) * 0.85);
  }
  // scallops above the band
  const sc = cell(u, 24);
  m = Math.max(m, smooth(1.6, 0.4, Math.abs(Math.hypot(sc, v - size - 7) - 9)) * (v > size + 7 ? 1 : 0), disc(sc, v - size - 22, 1.9));
  return m;
}

const WORK = {
  plain: (u, v) => band(u, v, 34),
  buti: (u, v) => {
    if (v < 80) return band(u, v, 42);
    const row = Math.round((v - 120) / 58);
    return sprig(cell(u + (row % 2 ? 32 : 0), 64), -(v - 120 - row * 58), 1);
  },
  stripes: (u, v) => (v < 64 ? band(u, v, 38) : Math.max(line(cell(u, 34), 0.9), disc(cell(u + 17, 34), cell(v, 17), 1.7))),
  checks: (u, v) => {
    if (v < 72) return band(u, v, 42);
    const a = cell(u + v, 74), b = cell(u - v, 74);
    return Math.max(line(a, 1.1), line(b, 1.1), disc(a, b, 4.4), flower((a > 0 ? a - 37 : a + 37) * 0.7, (b > 0 ? b - 37 : b + 37) * 0.7, 6));
  },
  temple: (u, v) => {
    if (v < 150) return band(u, v, 122);
    const row = Math.round((v - 210) / 96);
    return sprig(cell(u + (row % 2 ? 44 : 0), 88), -(v - 210 - row * 96), 0.8);
  },
  zari: (u, v) => {
    if (v < 110) return band(u, v, 78);
    const row = Math.round((v - 160) / 62);
    const y = v - 160 - row * 62, x = cell(u + (row % 2 ? 36 : 0), 72);
    return Math.max(flower(x, y, 14), smooth(1.2, 0.3, Math.abs(Math.hypot(x, y) - 21)) * 0.9, disc(cell(u + (row % 2 ? 0 : 36), 72), y, 2.2));
  },
};


/* ---- garment parts. x is measured from the centre line, both x and y in units of the picture height ---- */
const A = W / H;
const mix = (a, b, t) => a + (b - a) * t;
/** Piecewise smooth curve through [y, value] points. */
const curve = (pts) => (y) => {
  if (y <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (y <= pts[i][0]) return mix(pts[i - 1][1], pts[i][1], smooth(pts[i - 1][0], pts[i][0], y) * 0.5 + 0.5 * ((y - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0])));
  return pts.at(-1)[1];
};
/** Soft vertical folds at s (-1..1 across), in 0..1. */
function folds(s, y, n, seed) {
  const drift = (noise(s * 2 + seed, y * 4) - 0.5) * 0.3;
  const x = (s + drift) * n * Math.PI;
  const depth = 0.35 + 0.65 * noise((s + drift) * n * 0.5 + seed * 3.1, 1.5);
  return Math.pow(0.5 + 0.5 * Math.sin(x + seed), 0.8) * depth + Math.sin(x * 2.3 + y * 6) * 0.08;
}

const NECK = 0.062; // half width of the neck opening
const neckY = (x) => 0.098 + 0.05 * Math.sqrt(Math.max(0, 1 - (x / NECK) ** 2));
const shoulderY = (x) => 0.092 + Math.max(0, Math.abs(x) - NECK) * 0.26;

/** A front panel: half width by height, hem, folds that start at `from`. */
const panel = ({ w, from, hem, n, amp, seed, neck, over, x0 = () => 0, top = 0 }) => ({
  hem, neck,
  at: (x, y) => {
    const c = x0(y), hw = w(y), s = (x - c) / hw;
    return { s, hw, inside: Math.min(hw - Math.abs(x - c), y - (neck ? shoulderY(x) : over ? shoulderY(x) - 0.007 : top)), u: x * 1.0 };
  },
  z: (s, y, hw) => 0.05 * Math.sqrt(Math.max(0, 1.02 - s * s)) + amp * smooth(from, from + 0.3, y) * folds(s, y, n, seed) + 0.0035 * noise(s * 5 + seed, y * 14),
});
const SLEEVE = { ax: 0.163, ay: 0.186, bx: 0.262, by: 0.545 };
const sleeve = (sgn) => {
  const { ax, ay, bx, by } = SLEEVE, L = Math.hypot(bx - ax, by - ay), dx = (bx - ax) / L, dy = (by - ay) / L;
  return {
    sleeve: true,
    at: (X, y) => {
      const x = X * sgn, along = (x - ax) * dx + (y - ay) * dy, side = (x - ax) * dy - (y - ay) * dx, t = clamp(along / L);
      const hw = mix(0.0585, 0.05, t);
      const inside = along < 0 ? hw - Math.hypot(along, side) : Math.min(hw - Math.abs(side), L - along);
      return { s: side / hw, hw, inside, up: L - along, u: side };
    },
    z: (s, y) => 0.03 * Math.sqrt(Math.max(0, 1.02 - s * s)) + 0.006 * noise(s * 1.5 + sgn * 3, y * 22) + 0.004 * folds(s, y, 2, 5 + sgn),
  };
};
const leg = (sgn, w, top, hem, n, amp, seed, spread) => panel({ w, x0: (y) => sgn * spread(y), top, from: top - 0.15, hem, n, amp, seed });

const sleeves = [sleeve(-1), sleeve(1)];
const CUTS = {
  straight: [
    leg(-1, curve([[0.7, 0.085], [0.94, 0.062]]), 0.7, 0.945, 3, 0.018, 4, () => 0.082),
    leg(1, curve([[0.7, 0.085], [0.94, 0.062]]), 0.7, 0.945, 3, 0.018, 9, () => 0.082),
    ...sleeves,
    panel({ neck: true, w: curve([[0.1, 0.17], [0.135, 0.166], [0.25, 0.15], [0.4, 0.143], [0.84, 0.215]]), from: 0.3, hem: 0.815, n: 6, amp: 0.022, seed: 3 }),
  ],
  flare: [
    ...sleeves,
    panel({ neck: true, w: curve([[0.1, 0.17], [0.135, 0.166], [0.25, 0.148], [0.36, 0.128], [0.5, 0.18], [0.95, 0.355]]), from: 0.33, hem: 0.935, n: 13, amp: 0.032, seed: 11 }),
  ],
  twin: [
    leg(-1, curve([[0.5, 0.07], [0.62, 0.095], [0.96, 0.18]]), 0.5, 0.94, 6, 0.028, 21, curve([[0.5, 0.07], [0.62, 0.094], [0.96, 0.172]])),
    leg(1, curve([[0.5, 0.07], [0.62, 0.095], [0.96, 0.18]]), 0.5, 0.94, 6, 0.028, 37, curve([[0.5, 0.07], [0.62, 0.094], [0.96, 0.172]])),
    ...sleeves,
    panel({ neck: true, w: curve([[0.1, 0.17], [0.135, 0.166], [0.25, 0.15], [0.38, 0.143], [0.66, 0.212]]), from: 0.28, hem: 0.62, n: 6, amp: 0.02, seed: 8 }),
  ],
  drape: [panel({ w: curve([[0, 0.15], [0.95, 0.19]]), top: 0, from: -0.3, hem: 0.88, n: 8, amp: 0.034, seed: 6 })],
  dupatta: [
    // over the right shoulder, falling down the front
    panel({ w: curve([[0.08, 0.036], [0.3, 0.05], [0.9, 0.072]]), x0: curve([[0.08, 0.118], [0.3, 0.135], [0.9, 0.16]]), over: true, from: -0.2, hem: 0.77, n: 5, amp: 0.02, seed: 15 }),
  ],
};

/** Embroidery around the neck: a border along the neckline and a panel down the front. */
function yoke(x, y) {
  const u = x * H, dist = y < 0.2 ? Math.min(...[-1, -0.8, -0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.8, 1].map((k) => Math.hypot(x - k * NECK, y - neckY(k * NECK)))) * H : 99;
  let m = y > neckY(x) || Math.abs(x) > NECK ? Math.max(line(dist - 4, 1.8), line(dist - 26, 1.2), dist < 30 ? flower(cell(Math.atan2(y - 0.1, x) * 74, 26), dist - 15, 8) : 0) : 0;
  const v = (y - 0.148) * H, len = 190, half = 30;
  if (v > 24 && v < len && Math.abs(u) < half + 6) {
    const point = half * smooth(len, len - 46, v);
    m = Math.max(m, line(Math.abs(u) - point, 1.5), Math.abs(u) < point - 4 ? Math.max(sprig(Math.abs(u) - 16, cell(v, 30), 0.72), line(Math.abs(u) - 3.5, 0.8)) : 0);
  }
  return m;
}

/** How the parts of a cut are lit, and where thread sits on them. */
for (const [cut, parts] of Object.entries(CUTS)) {
  const px4 = () => Buffer.alloc(W * H * 4);
  const shade = px4();
  const works = cut === "dupatta" ? { work: WORK.buti } : WORK;
  const masks = Object.fromEntries(Object.keys(works).map((k) => [k, px4().fill(255)]));
  for (const k in masks) for (let i = 3; i < masks[k].length; i += 4) masks[k][i] = 0;
  const body = parts.at(-1);
  for (const p of parts) {
    for (let py = 0; py < H; py++) {
      const y = py / H;
      for (let px = 0; px < W; px++) {
        const x = px / H - A / 2;
        const q = p.at(x, y);
        if (q.inside < -0.002 || (p.hem && y > p.hem + 0.03)) continue;
        const z = p.z(q.s, y, q.hw);
        const hem = p.hem ? p.hem + (z - 0.045) * 0.42 + 0.006 * (1 - q.s * q.s) : 9;
        const neckGap = p.neck && Math.abs(x) < NECK && y < neckY(x);
        const edge = clamp(q.inside * H + 0.5) * clamp((hem - y) * H + 0.5);
        if (edge <= 0) continue;
        const e = 1.5 / H;
        const qx = p.at(x + e, y), qy = p.at(x, y + e);
        const nx = -(p.z(clamp(qx.s, -1, 1), y, q.hw) - z) / e, ny = -(p.z(clamp(qy.s, -1, 1), y + e, q.hw) - z) / e;
        const nl = Math.hypot(nx * 0.8, ny * 0.6, 1);
        const dif = clamp((nx * 0.8 * -0.5 + ny * 0.6 * -0.3 + 0.82) / nl);
        const spec = Math.pow(clamp((nx * 0.8 * -0.34 + ny * 0.6 * -0.2 + 0.92) / nl), 16);
        let light = 1;
        if (p !== body && !p.sleeve && body.hem < 0.9) light *= 0.55 + 0.45 * smooth(-0.01, 0.07, y - body.hem); // under the kurta
        if (p.sleeve) light *= 0.72 + 0.28 * smooth(0, 0.03, Math.abs(x) - body.at(x, y).hw);
        light *= 0.82 + 0.18 * smooth(0, 0.012, q.inside);
        const weave = (hash(px, Math.floor(py / 3)) - 0.5) * 0.026 + (hash(Math.floor(px / 3), py) - 0.5) * 0.026;
        let g = 24 + 104 * dif * light + 30 * spec * light + weave * 128;
        // placket, armhole seam and the inside of the back neck
        if (p.neck) g *= 1 - 0.5 * line(x * H, 0.8) * (y > 0.14 && y < 0.27 ? 1 : 0);
        if (neckGap) g = y < 0.112 ? 74 : 48;
        const alpha = neckGap && y < 0.104 + 0.01 * (1 - (x / NECK) ** 2) ? 0 : edge;
        const i = (py * W + px) * 4;
        const old = shade[i + 3] / 255;
        shade[i] = shade[i + 1] = shade[i + 2] = clamp(g * alpha + shade[i] * (1 - alpha), 0, 255) / Math.max(alpha + old * (1 - alpha), 0.001);
        shade[i + 3] = Math.max(shade[i + 3], Math.round(alpha * 255));
        // thread follows the cloth: shifted sideways where it folds
        const fold = p.hem ? Math.sin(q.s * 9 + y * 5) * 5 : 0;
        const u = (cut === "flare" ? q.s * mix(150, 420, smooth(0.3, 0.93, y)) : (x - (p.neck ? 0 : 0)) * H) + fold + 500;
        const v = (p.sleeve ? q.up : hem - y) * H;
        for (const k in works) {
          let m = 0;
          if (!neckGap) {
            if (p.sleeve) m = v < 40 ? band(q.u * H + 200, v, 22) : k === "plain" || k === "temple" ? 0 : works[k](q.u * H + 200, v + 130);
            else m = works[k](u, v);
            if (p.neck && y < 0.37) {
              const near = Math.abs(x) < 0.05 || y < 0.19;
              m = Math.max(near && Math.abs(x) < 0.1 ? 0 : m, yoke(x, y));
            }
            if (!p.neck && !p.sleeve && cut === "straight" && v > 60) m = 0; // plain salwar with an embroidered ankle
          }
          const j = i + 3;
          masks[k][j] = Math.round(clamp(m) * edge * 255 * (0.8 + 0.2 * hash(px * 1.3, py)) + masks[k][j] * (1 - alpha));
        }
      }
    }
  }
  const save = (buf, name, o) => sharp(buf, { raw: { width: W, height: H, channels: 4 } }).webp(o).toFile(`${OUT}/${name}.webp`);
  await save(shade, cut, { quality: 82, alphaQuality: 90 });
  for (const k in masks) await save(masks[k], `${cut}-${k}`, { quality: 40, alphaQuality: 75 });
}

// the hanger: a wooden bar under the shoulders and a wire hook
const X = W / 2;
await sharp(
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" fill="none" stroke-linecap="round">
    <path d="M${X} 92V62c0-10 17-10 17-26a17 17 0 0 0-34 0" stroke="#8d8587" stroke-width="4"/>
    <path d="M${X - 160} 138Q${X - 60} 92 ${X} 90T${X + 160} 138" stroke="#b08a62" stroke-width="13"/>
    <path d="M${X - 158} 135Q${X - 60} 89 ${X} 87T${X + 158} 135" stroke="#d3b28a" stroke-width="3"/></svg>`),
).webp({ quality: 85 }).toFile(`${OUT}/hanger.webp`);
console.log("cloth rendered");
