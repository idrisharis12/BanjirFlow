// Procedural Klang Valley heightfield (items 2* & 7*).
// Grid: 64x64 cells covering ~48km x 48km at 750m/cell. Real 30m DEM tiles
// (item 4) swap in later behind the same sampleElevation(gx, gy) interface.

export const GRID = 64;
export const CELL_KM = 0.75;
/** Vertical exaggeration for demo legibility */
export const Z_SCALE = 60;

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function hash(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function valueNoise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const a = hash(xi, yi);
  const b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1);
  const d = hash(xi + 1, yi + 1);
  const u = smooth(xf);
  const v = smooth(yf);
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
}

function fbm(x: number, y: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise(x * freq, y * freq);
    amp *= 0.5;
    freq *= 2;
  }
  return sum;
}

import { PLACES } from "../data/places";

// River corridors in grid coords — water spills out of these banks (item 7).
export interface Corridor {
  name: string;
  points: Array<[number, number]>;
  width: number;
}

export const CORRIDORS: Corridor[] = [
  {
    name: "Sg. Klang",
    points: [[40, 8], [34, 16], [31, 24], [31, 29], [26, 33], [18, 34], [10, 24], [5, 19]],
    width: 1.6,
  },
  {
    name: "Sg. Gombak",
    points: [[38, 12], [34, 20], [32, 27], [31, 29]],
    width: 1.0,
  },
  {
    name: "Sg. Langat",
    points: [[52, 46], [48, 42], [46, 38], [42, 36], [36, 40], [30, 44]],
    width: 1.2,
  },
  {
    name: "Sg. Keroh",
    points: [[22, 20], [24, 26], [27, 32], [26, 33]],
    width: 0.8,
  },
  {
    name: "Sg. Jelok",
    points: [[48, 34], [46, 37], [45, 37]],
    width: 0.6,
  },
];

function distToSegment(p: Array<[number, number]>, x: number, y: number, a: [number, number], b: [number, number]): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((x - a[0]) * dx + (y - a[1]) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const px = a[0] + t * dx - x;
  const py = a[1] + t * dy - y;
  return Math.sqrt(px * px + py * py);
}

export function corridorDistance(x: number, y: number): { dist: number; corridor: Corridor | null } {
  let best = Infinity;
  let bestC: Corridor | null = null;
  for (const c of CORRIDORS) {
    for (let i = 0; i < c.points.length - 1; i++) {
      const d = distToSegment(c.points, x, y, c.points[i], c.points[i + 1]);
      if (d < best) {
        best = d;
        bestC = c;
      }
    }
  }
  return { dist: best, corridor: bestC };
}

/**
 * Elevation in metres MSL at grid coords. Klang Valley shape: coastal flat
// in the west, KL valley bowl, Titiwangsa ridge north-east, gentler south.
 */
export function elevationAt(x: number, y: number): number {
  // Base: fbm hills
  let h = fbm(x * 0.09, y * 0.09) * 90;

  // Titiwangsa ridge along the north-east
  const ridge = Math.exp(-Math.pow((x - y - 14) / 10, 2)) * 120;
  h += ridge;

  // KL bowl: lower area around (31, 29)
  const bowl = Math.exp(-((x - 31) ** 2 + (y - 29) ** 2) / 90) * -25;
  h += bowl;

  // Coastal plain west of x=10, dropping to ~2m at x=0
  if (x < 10) h = h * (x / 10) ** 1.5 + 2;

  // Carve river corridors so banks read clearly
  const { dist } = corridorDistance(x, y);
  const carve = Math.exp(-(dist ** 2) / 3) * -8;
  h += carve;

  // Sri Muda basin: famously flat & low
  const muda = Math.exp(-((x - 12) ** 2 + (y - 22) ** 2) / 20) * -4;
  h += muda;

  // Anchor pins to their declared elevations so the breach math is exact.
  for (const p of PLACES) {
    const d2 = (x - p.gx) ** 2 + (y - p.gy) ** 2;
    const w = Math.exp(-d2 / 3); // ~1-cell radius of influence
    if (w > 0.01) h = h * (1 - w) + p.elevation * w;
  }

  return Math.max(0.5, h);
}

/** Water depth (m) at grid point for a given sea/river level above MSL. */
export function waterDepthAt(x: number, y: number, waterLevelMsl: number): number {
  const h = elevationAt(x, y);
  const { dist, corridor } = corridorDistance(x, y);
  // Water rises faster near corridors (bank overtopping) — item 7 visual.
  let depth = waterLevelMsl - h;
  if (corridor && dist < corridor.width + 3) {
    depth += Math.max(0, (waterLevelMsl - (h + 2)) * 0.3); // extra spill near banks
  }
  return Math.max(0, depth);
}
