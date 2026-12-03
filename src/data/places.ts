// Preset pins, landmarks, river gauges, floodwave lag table and replay scenarios.
// Coordinates & elevations are demo-grade approximations to be refined with 30m
// DEM tiles (item 4, post-hackathon) and live InfoBanjir station IDs (item 11).

export interface Place {
  id: string;
  name: string;
  nameBm: string;
  state: string;
  /** Approximate centre in Klang Valley local grid (see terrain/heightfield) */
  gx: number;
  gy: number;
  /** Ground elevation at pin (metres, MSL) */
  elevation: number;
  /** Doorstep height above local ground (m) — typical for archetype */
  doorstep: number;
  archetype: "terrace" | "kampung" | "semid" | "shophouse" | "campus";
  basin: string;
  river: string;
  /** Nearest PPS (evacuation centre) */
  pps: string;
  ppsBearing: number; // compass degrees
  ppsDistanceKm: number;
  risk: "high" | "medium" | "low";
}

export const PLACES: Place[] = [
  {
    id: "sri-muda",
    name: "Taman Sri Muda, Shah Alam",
    nameBm: "Taman Sri Muda, Shah Alam",
    state: "Selangor",
    gx: 12,
    gy: 22,
    elevation: 8.0,
    doorstep: 0.15,
    archetype: "terrace",
    basin: "Sg. Klang",
    river: "Sg. Rengam / Sg. Klang",
    pps: "Dewan Seri Muda / SMK Sri Muda",
    ppsBearing: 45,
    ppsDistanceKm: 1.4,
    risk: "high",
  },
  {
    id: "kampung-baru",
    name: "Kampung Baru, KL",
    nameBm: "Kampung Baru, Kuala Lumpur",
    state: "KL",
    gx: 32,
    gy: 30,
    elevation: 24.0,
    doorstep: 0.3,
    archetype: "kampung",
    basin: "Sg. Klang",
    river: "Sg. Klang / Sg. Gombak",
    pps: "Dewan Kampung Baru",
    ppsBearing: 200,
    ppsDistanceKm: 0.8,
    risk: "medium",
  },
  {
    id: "taman-desa",
    name: "Taman Desa, KL",
    nameBm: "Taman Desa, Kuala Lumpur",
    state: "KL",
    gx: 24,
    gy: 26,
    elevation: 60.0,
    doorstep: 0.15,
    archetype: "terrace",
    basin: "Sg. Keroh / Sg. Klang",
    river: "Sg. Keroh",
    pps: "PPS Taman Desa",
    ppsBearing: 110,
    ppsDistanceKm: 2.1,
    risk: "medium",
  },
  {
    id: "kajang",
    name: "Kajang, Selangor",
    nameBm: "Kajang, Selangor",
    state: "Selangor",
    gx: 46,
    gy: 38,
    elevation: 40.0,
    doorstep: 0.2,
    archetype: "terrace",
    basin: "Sg. Langat",
    river: "Sg. Langat / Sg. Jelok",
    pps: "Dewan Sri Sarjana Kajang",
    ppsBearing: 160,
    ppsDistanceKm: 1.9,
    risk: "high",
  },
  {
    id: "kuchai-lama",
    name: "Kuchai Lama, KL",
    nameBm: "Kuchai Lama, Kuala Lumpur",
    state: "KL",
    gx: 27,
    gy: 32,
    elevation: 22.0,
    doorstep: 0.15,
    archetype: "terrace",
    basin: "Sg. Klang (mid)",
    river: "Sg. Keroh / Sg. Klang",
    pps: "PPS Kuchai Lama",
    ppsBearing: 90,
    ppsDistanceKm: 1.2,
    risk: "high",
  },
  {
    id: "meru-klang",
    name: "Meru, Klang",
    nameBm: "Meru, Klang",
    state: "Selangor",
    gx: 4,
    gy: 18,
    elevation: 6.5,
    doorstep: 0.2,
    archetype: "semid",
    basin: "Sg. Klang (lower)",
    river: "Sg. Damansara / Sg. Klang",
    pps: "Dewan Meru Ria",
    ppsBearing: 30,
    ppsDistanceKm: 2.6,
    risk: "high",
  },
  {
    id: "apu",
    name: "APU Bukit Jalil",
    nameBm: "APU Bukit Jalil, Kuala Lumpur",
    state: "KL",
    gx: 34,
    gy: 40,
    elevation: 45.0,
    doorstep: 0.1,
    archetype: "campus",
    basin: "Sg. Keroh / Sg. Klang",
    river: "Sg. Keroh",
    pps: "Audi 6, APU (campus hall)",
    ppsBearing: 0,
    ppsDistanceKm: 0.2,
    risk: "low",
  },
];

/** 3D landmark silhouettes (item 3) — instant orientation anchors. */
export interface Landmark {
  id: string;
  name: string;
  gx: number;
  gy: number;
  height: number; // metres
  shape: "tower-pair" | "tower" | "cave" | "dome" | "block";
  color: number;
}

export const LANDMARKS: Landmark[] = [
  { id: "klcc", name: "Petronas Twin Towers", gx: 31, gy: 29, height: 452, shape: "tower-pair", color: 0x9fb8d4 },
  { id: "m118", name: "Merdeka 118", gx: 30, gy: 28, height: 678, shape: "tower", color: 0x8aa3c0 },
  { id: "trx", name: "TRX", gx: 33, gy: 30, height: 444, shape: "tower", color: 0x7d97b5 },
  { id: "batu-caves", name: "Batu Caves", gx: 38, gy: 20, height: 100, shape: "cave", color: 0xc9a86a },
  { id: "blue-mosque", name: "Shah Alam Blue Mosque", gx: 10, gy: 20, height: 70, shape: "dome", color: 0x6fa8dc },
  { id: "apu-block", name: "APU Bukit Jalil", gx: 34, gy: 40, height: 55, shape: "block", color: 0xb0bec5 },
];

/**
 * Floodwave lag table (item 15). Upstream rain -> downstream arrival.
 * Source: JPS public floodwave guidance + Dec 2021 event reconstruction.
 */
export interface LagRoute {
  from: string;
  to: string;
  hours: number;
  note: string;
}

export const LAG_ROUTES: LagRoute[] = [
  { from: "Hulu Langat", to: "Kajang", hours: 2.5, note: "Sg. Langat main stem" },
  { from: "Kajang", to: "Dengkil", hours: 4.5, note: "Sg. Langat lower" },
  { from: "Ampang", to: "KL City", hours: 1.5, note: "Sg. Klang via SMART intake" },
  { from: "KL City", to: "Sri Muda", hours: 5, note: "Sg. Klang lower basin" },
  { from: "Batu Dam", to: "Sentul", hours: 2, note: "Sg. Batu release" },
  { from: "Semenyih Dam", to: "Kajang", hours: 3, note: "Sg. Semenyih spillway" },
];

/**
 * Historical replay scenarios (item 16). Water depth series are reconstructed
 * approximations for demo purposes; benchmarked in the pitch against published
 * JPS/press depth reports for Dec 2021 Sri Muda.
 */
export interface ReplayScenario {
  id: string;
  label: string;
  date: string;
  locationId: string;
  /** mm/hr rain profile (hourly, first 12h) */
  rainMmHr: number[];
  /** peak water level above ground at the pin (m) */
  peakDepth: number;
  summary: string;
}

export const REPLAYS: ReplayScenario[] = [
  {
    id: "sri-muda-2021",
    label: "Dec 2021 — Taman Sri Muda",
    date: "2021-12-18",
    locationId: "sri-muda",
    rainMmHr: [12, 28, 45, 38, 55, 62, 40, 18, 8, 4, 2, 1],
    peakDepth: 1.6,
    summary: "1-in-100yr monsoon surge; Sg. Klang overtopped, 8pm doorstep breach, ~20k homes affected.",
  },
  {
    id: "kuchai-2022",
    label: "Mar 2022 — Kuchai Lama",
    date: "2022-03-07",
    locationId: "kuchai-lama",
    rainMmHr: [8, 35, 60, 50, 30, 12, 5, 2, 1, 1, 0, 0],
    peakDepth: 0.9,
    summary: "Convective downburst over Sg. Keroh corridor; flash flood at Old Klang Road junction.",
  },
  {
    id: "kajang-2024",
    label: "Oct 2024 — Kajang",
    date: "2024-10-16",
    locationId: "kajang",
    rainMmHr: [10, 22, 40, 52, 44, 25, 10, 4, 2, 0, 0, 0],
    peakDepth: 0.7,
    summary: "Sg. Jelok backflow + saturated antecedent soils after 3 days of rain.",
  },
];

/** Port Klang king-tide backflow multiplier (item 13). */
export function kingTideMultiplier(date: Date): number {
  // Spring tide windows: multiplier peaks ~1.25, neap ~1.0. Demo approximation
  // using lunar half-cycle (14.77 days).
  const lunar = 14.77;
  const days = Date.now() / 86400000;
  const phase = Math.abs(((days % lunar) / lunar) * 2 - 1); // 1 = spring
  return 1 + 0.25 * phase;
}

/** JPS InfoBanjir gauge stations (item 11) — static fallback set. */
export interface Gauge {
  id: string;
  river: string;
  station: string;
  gx: number;
  gy: number;
  /** current level in metres; thresholds in metres */
  level: number;
  normal: number;
  alert: number;
  warning: number;
  danger: number;
}

export const GAUGES: Gauge[] = [
  { id: "sk-sulaiman", river: "Sg. Klang", station: "Jambatan Sulaiman", gx: 31, gy: 29, level: 26.5, normal: 24.0, alert: 25.5, warning: 26.4, danger: 27.2 },
  { id: "sk-tiara", river: "Sg. Klang", station: "Taman Tiara, Klang", gx: 8, gy: 19, level: 5.8, normal: 3.0, alert: 4.5, warning: 5.5, danger: 6.2 },
  { id: "langat-kajang", river: "Sg. Langat", station: "Kajang", gx: 46, gy: 38, level: 31.2, normal: 28.5, alert: 30.0, warning: 31.0, danger: 32.5 },
  { id: "sg-jelok", river: "Sg. Jelok", station: "Kajang", gx: 45, gy: 37, level: 22.8, normal: 20.0, alert: 22.0, warning: 23.0, danger: 24.0 },
];

export function gaugeStatus(g: Gauge): "normal" | "alert" | "warning" | "danger" {
  if (g.level >= g.danger) return "danger";
  if (g.level >= g.warning) return "warning";
  if (g.level >= g.alert) return "alert";
  return "normal";
}
