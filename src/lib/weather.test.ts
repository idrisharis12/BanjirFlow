// Calibration tests: rainToWaterLevel must reproduce historical flood peaks.
// Run: npx vitest run (add vitest if not installed) — or `node --experimental-vm-modules` style via tsc.
// Kept dependency-free so it runs anywhere: plain assertions, no framework.

import { rainToWaterLevel, basinParams } from "./weather";

const REPLAY_TARGETS = [
  { label: "Dec 2021 Sri Muda", rain: [12, 28, 45, 38, 55, 62, 40, 18, 8, 4, 2, 1], place: { risk: "high" as const, elevation: 8 }, expectedPeak: 1.6 },
  { label: "Mar 2022 Kuchai Lama", rain: [8, 35, 60, 50, 30, 12, 5, 2, 1, 1, 0, 0], place: { risk: "high" as const, elevation: 22 }, expectedPeak: 0.9 },
  { label: "Oct 2024 Kajang", rain: [10, 22, 40, 52, 44, 25, 10, 4, 2, 0, 0, 0], place: { risk: "high" as const, elevation: 40 }, expectedPeak: 0.7 },
];

let failures = 0;
function check(name: string, cond: boolean, detail: string) {
  if (!cond) {
    failures++;
    console.error(`FAIL  ${name} — ${detail}`);
  } else {
    console.log(`ok    ${name} (${detail})`);
  }
}

for (const t of REPLAY_TARGETS) {
  const { peak, hoursToPeak } = rainToWaterLevel(t.rain, t.place, 1);
  const err = Math.abs(peak - t.expectedPeak) / t.expectedPeak;
  check(
    `${t.label} peak ≈ ${t.expectedPeak} m`,
    err <= 0.15,
    `got ${peak.toFixed(2)} m (${(err * 100).toFixed(1)}% error, peak at h${hoursToPeak})`
  );
}

// Sanity: no rain → no flood
const dry = rainToWaterLevel(new Array(24).fill(0), { risk: "high", elevation: 8 }, 1);
check("dry 24h stays at 0 m", dry.peak < 0.01, `peak ${dry.peak.toFixed(3)} m`);

// King tide amplifies
const tide = rainToWaterLevel(REPLAY_TARGETS[0].rain, REPLAY_TARGETS[0].place, 1.25);
check("king tide ×1.25 amplifies peak", tide.peak > REPLAY_TARGETS[0].expectedPeak, `peak ${tide.peak.toFixed(2)} m`);

// Low-risk / high-elevation basin floods less than high-risk / low basin on same rain
const rain = REPLAY_TARGETS[0].rain;
const hi = rainToWaterLevel(rain, { risk: "high", elevation: 8 }, 1).peak;
const lo = rainToWaterLevel(rain, { risk: "low", elevation: 45 }, 1).peak;
check("low-risk upland floods less", lo < hi, `low ${lo.toFixed(2)} m < high ${hi.toFixed(2)} m`);

// params monotonic in elevation
const d1 = basinParams({ risk: "high", elevation: 5 }).decay;
const d2 = basinParams({ risk: "high", elevation: 60 }).decay;
check("decay faster at higher elevation", d1 > d2, `${d1} > ${d2}`);

if (failures > 0) {
  console.error(`\n${failures} test(s) FAILED`);
  throw new Error(`${failures} test(s) FAILED`);
}
console.log("\nAll weather-model calibration tests passed");
