import React, { useEffect, useMemo, useRef, useState } from "react";
import { Viewport3D, type ViewportState } from "./three/Viewport3D";
import {
  PLACES,
  REPLAYS,
  GAUGES,
  gaugeStatus,
  LAG_ROUTES,
  kingTideMultiplier,
  type Place,
} from "./data/places";
import { fetchOpenMeteo, rainToWaterLevel, type HourlyRain } from "./lib/weather";
import { FridgeSheet } from "./components/FridgeSheet";
import { elevationAt, waterDepthAt } from "./terrain/heightfield";

type Look = "tactical" | "hacker" | "paper";
type Shot = "city" | "dive";

interface DeepLinkState {
  pin: string;
  water: number; // metres above pin's ground
  look: Look;
  shot: Shot;
}

function parseDeepLink(): DeepLinkState {
  const q = new URLSearchParams(window.location.search);
  const pin = q.get("pin") ?? PLACES[0].id;
  const water = Math.min(2.5, Math.max(0, parseFloat(q.get("water") ?? "1.0") || 1.0));
  const look = (["tactical", "hacker", "paper"] as const).find((l) => l === q.get("look")) ?? "tactical";
  const shot = (["city", "dive"] as const).find((s) => s === q.get("shot")) ?? "city";
  return { pin, water, look, shot };
}

const GAUGE_COLORS: Record<string, string> = {
  normal: "#3ddc97",
  alert: "#ffb020",
  warning: "#ff7847",
  danger: "#ff5d5d",
};

const App: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<Viewport3D | null>(null);
  const [state, setState] = useState<DeepLinkState>(() => parseDeepLink());
  const [hour, setHour] = useState(12);
  const [rain, setRain] = useState<HourlyRain | null>(null);
  const [live, setLive] = useState(false);
  const [replayId, setReplayId] = useState<string | null>(null);
  const [contrast, setContrast] = useState(false);

  const place = useMemo(
    () => PLACES.find((p) => p.id === state.pin) ?? PLACES[0],
    [state.pin]
  );

  // Init 3D once
  useEffect(() => {
    if (!mountRef.current) return;
    const vp = new Viewport3D(mountRef.current);
    viewportRef.current = vp;
    return () => {
      vp.dispose();
      viewportRef.current = null;
    };
  }, []);

  // Push state into the 3D viewport every change
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const depth = waterDepthAt(place.gx, place.gy, place.elevation + state.water);
    const vs: ViewportState = {
      waterLevelMsl: place.elevation + state.water,
      rainIntensity: replayId ? 0.7 : rain ? Math.min(1, currentMm(rain, hour) / 30) : 0.3,
      timeOfDay: (hour % 24) / 24,
      look: state.look,
      pinId: place.id,
      cameraTarget:
        state.shot === "dive"
          ? { x: place.gx, y: place.gy }
          : { x: 22, y: 26 },
      cameraZoom: state.shot === "dive" ? 14 : 60,
    };
    vp.setState(vs);
  }, [state, hour, rain, place, replayId]);

  // Deep links (item 27)
  useEffect(() => {
    const q = new URLSearchParams();
    q.set("pin", state.pin);
    q.set("water", state.water.toFixed(2));
    q.set("look", state.look);
    q.set("shot", state.shot);
    window.history.replaceState(null, "", `?${q.toString()}`);
  }, [state]);

  // Live Open-Meteo (item 6)
  useEffect(() => {
    let cancelled = false;
    fetchOpenMeteo().then((r) => {
      if (!cancelled && r) {
        setRain(r);
        setLive(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.contrast = contrast ? "high" : "";
  }, [contrast]);

  const waterMsl = place.elevation + state.water;
  const depth = waterDepthAt(place.gx, place.gy, waterMsl);
  const breached = depth > place.doorstep;
  const tide = kingTideMultiplier(new Date());
  const replay = REPLAYS.find((r) => r.id === replayId) ?? null;

  const scenario = useMemo(() => {
    const profile = replay ? replay.rainMmHr : rain?.mm.slice(0, 72) ?? null;
    if (!profile) return null;
    return rainToWaterLevel(profile, place, tide);
  }, [replay, rain, place, tide]);

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href);
  };

  return (
    <div className="flex h-full flex-col">
      {/* Top bar: brand + address + look */}
      <header className="flex flex-wrap items-center gap-2 px-3 py-2" style={{ background: "var(--panel)" }}>
        <span className="text-lg font-bold tracking-tight">
          Banjir<span style={{ color: "var(--accent)" }}>Flow</span>
        </span>
        <select
          value={state.pin}
          onChange={(e) => setState((s) => ({ ...s, pin: e.target.value }))}
          className="rounded bg-[var(--panel-2)] px-2 py-1 text-sm outline-none"
          aria-label="Choose location"
        >
          {PLACES.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} · {p.risk} risk
            </option>
          ))}
        </select>
        <div className="ml-auto flex items-center gap-1">
          {(["tactical", "hacker", "paper"] as const).map((l) => (
            <button
              key={l}
              onClick={() => setState((s) => ({ ...s, look: l }))}
              className="rounded px-2 py-1 text-xs capitalize"
              style={{
                background: state.look === l ? "var(--accent)" : "var(--panel-2)",
                color: state.look === l ? "#0f1a2b" : "var(--text)",
              }}
            >
              {l}
            </button>
          ))}
          <button
            onClick={() => setContrast((c) => !c)}
            className="rounded px-2 py-1 text-xs"
            style={{ background: contrast ? "var(--accent)" : "var(--panel-2)" }}
            title="High contrast (WCAG AA)"
          >
            AA
          </button>
        </div>
      </header>

      {/* 3D viewport */}
      <div className="relative flex-1 overflow-hidden">
        <div ref={mountRef} className="absolute inset-0" />
        {/* Shot toggle */}
        <div className="absolute left-2 top-2 flex gap-1">
          {(["city", "dive"] as const).map((sh) => (
            <button
              key={sh}
              onClick={() => setState((s) => ({ ...s, shot: sh }))}
              className="rounded px-3 py-1 text-xs font-medium"
              style={{
                background: state.shot === sh ? "var(--accent)" : "var(--panel-2)",
                color: state.shot === sh ? "#0f1a2b" : "var(--text)",
              }}
            >
              {sh === "city" ? "Klang Valley" : "Doorstep Dive"}
            </button>
          ))}
        </div>
        {/* Live badge */}
        <div className="absolute right-2 top-2 rounded px-2 py-1 text-xs" style={{ background: "var(--panel)", opacity: 0.9 }}>
          {live ? "● Live Open-Meteo" : "Offline profile"} · King tide ×{tide.toFixed(2)}
        </div>
      </div>

      {/* Bottom panel: slider + timeline + doorstep card */}
      <div className="grid gap-2 p-2 md:grid-cols-3" style={{ background: "var(--panel)" }}>
        {/* Flood slider + timeline */}
        <div className="space-y-2 md:col-span-2">
          <div>
            <label htmlFor="water" className="mb-1 flex items-baseline justify-between text-sm">
              <span>
                Water rise <b style={{ color: breached ? "var(--danger)" : "var(--ok)" }}>+{state.water.toFixed(2)} m</b>
                {breached && " — BREACHED: water above doorstep"}
              </span>
              <span className="text-xs" style={{ color: "var(--text-dim)" }}>
                breach at +{place.doorstep.toFixed(2)} m
              </span>
            </label>
            <input
              id="water"
              type="range"
              min={0}
              max={2.5}
              step={0.05}
              value={state.water}
              onChange={(e) => setState((s) => ({ ...s, water: parseFloat(e.target.value) }))}
              className="w-full accent-[var(--accent)]"
            />
          </div>
          <div>
            <label htmlFor="hour" className="mb-1 flex justify-between text-sm">
              <span>72-hour timeline (sky & rain)</span>
              <span className="text-xs" style={{ color: "var(--text-dim)" }}>
                {String(Math.floor(hour)).padStart(2, "0")}:00 ·{" "}
                {rain ? `${currentMm(rain, hour).toFixed(1)} mm/hr` : "replay profile"}
              </span>
            </label>
            <input
              id="hour"
              type="range"
              min={0}
              max={71}
              step={1}
              value={hour}
              onChange={(e) => setHour(parseFloat(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
          </div>
          {/* Replay picker (item 16) */}
          <div className="flex flex-wrap gap-1">
            {REPLAYS.map((r) => (
              <button
                key={r.id}
                onClick={() => {
                  setReplayId(replayId === r.id ? null : r.id);
                  const p = PLACES.find((pl) => pl.id === r.locationId)!;
                  setState((s) => ({ ...s, pin: p.id, water: r.peakDepth }));
                }}
                className="rounded px-2 py-1 text-xs"
                style={{
                  background: replayId === r.id ? "var(--warn)" : "var(--panel-2)",
                  color: replayId === r.id ? "#1a1205" : "var(--text)",
                }}
              >
                ▶ {r.label}
              </button>
            ))}
            {replay && <span className="self-center text-xs" style={{ color: "var(--text-dim)" }}>{replay.summary}</span>}
          </div>
        </div>

        {/* Doorstep card (items 26/31/33/37) */}
        <DoorstepCard
          place={place}
          depth={depth}
          water={state.water}
          profile={viewportRef.current?.elevationProfile(place) ?? []}
          scenarioPeak={scenario?.peak ?? null}
          hoursToPeak={scenario?.hoursToPeak ?? null}
          onShare={handleShare}
        />
      </div>

      {/* Gauges + lag (items 11/13/15) */}
      <footer className="flex flex-wrap items-center gap-2 px-3 py-1 text-xs" style={{ background: "var(--panel-2)" }}>
        {GAUGES.map((g) => {
          const st = gaugeStatus(g);
          return (
            <span key={g.id} className="flex items-center gap-1" title={`${g.river} @ ${g.station}`}>
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ background: GAUGE_COLORS[st] }}
              />
              {g.station} {g.level.toFixed(1)}m
            </span>
          );
        })}
        <span className="mx-1 opacity-40">|</span>
        <span style={{ color: "var(--text-dim)" }}>
          Floodwave: {LAG_ROUTES.slice(0, 3).map((l) => `${l.from}→${l.to} ${l.hours}h`).join(" · ")}
        </span>
      </footer>
    </div>
  );
};

function currentMm(rain: HourlyRain, hour: number): number {
  const i = Math.min(rain.mm.length - 1, Math.max(0, Math.floor(hour)));
  return rain.mm[i] ?? 0;
}

const DoorstepCard: React.FC<{
  place: Place;
  depth: number;
  water: number;
  profile: Array<{ km: number; elev: number }>;
  scenarioPeak: number | null;
  hoursToPeak: number | null;
  onShare: () => void;
}> = ({ place, depth, water, profile, scenarioPeak, hoursToPeak, onShare }) => {
  const [showPrint, setShowPrint] = useState(false);
  const breached = depth > place.doorstep;
  // Barrier spec: stop the CURRENT slider level + 20cm freeboard
  const barrier = Math.max(0, water + 0.2);
  const sandbags = Math.ceil((barrier * 8) / 0.15) * 3; // 3-entry perimeter, item 31
  const polyM = Math.ceil(barrier * 6 * 3);

  return (
    <div
      className="space-y-2 rounded p-3 text-sm"
      style={{ background: "var(--panel-2)", borderColor: "var(--danger)", borderWidth: breached ? 2 : 0 }}
    >
      <div className="flex items-baseline justify-between">
        <b>{place.name}</b>
        <span className="flex gap-1">
          <button onClick={onShare} className="rounded px-2 py-0.5 text-xs" style={{ background: "var(--accent)", color: "#0f1a2b" }}>
            Copy share link
          </button>
          <button
            onClick={() => {
              setShowPrint(true);
              // render then open the print dialog for the A4 sheet only
              setTimeout(() => window.print(), 50);
            }}
            className="rounded px-2 py-0.5 text-xs"
            style={{ background: "var(--panel)", color: "var(--text)" }}
            title="Print A4 fridge emergency sheet"
          >
            Print A4
          </button>
        </span>
      </div>
      {showPrint && <FridgeSheet place={place} water={water} depth={depth} />}
      <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-xs">
        <span>Elevation: {place.elevation.toFixed(1)} m MSL</span>
        <span>Doorstep: +{place.doorstep.toFixed(2)} m</span>
        <span>Basin: {place.basin}</span>
        <span>PPS: {place.pps} ({place.ppsDistanceKm} km)</span>
      </div>
      {scenarioPeak !== null && (
        <div className="rounded p-2 text-xs" style={{ background: "var(--panel)" }}>
          72h scenario peak: <b>+{scenarioPeak.toFixed(2)} m</b> in {hoursToPeak}h
          {scenarioPeak > place.doorstep && (
            <span style={{ color: "var(--danger)" }}> — breach expected, prepare NOW</span>
          )}
        </div>
      )}
      {/* Cross-section slice (item 26) */}
      {profile.length > 0 && <CrossSection profile={profile} waterMsl={place.elevation + water} doorstep={place.doorstep} placeElev={place.elevation} />}
      <div className="text-xs" style={{ color: breached ? "var(--danger)" : "var(--ok)" }}>
        {breached
          ? `⚠ Water ${((depth - place.doorstep) * 100).toFixed(0)} cm above doorstep — cut mains power at DB, lift appliances`
          : "✓ Doorstep dry — monitor gauges"}
      </div>
      <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-xs">
        <span>Barrier spec: {barrier.toFixed(2)} m (incl. 20cm freeboard)</span>
        <span>≈ {sandbags} sandbags (3 entries)</span>
        <span>Polythene: {polyM} m</span>
        <span>Fridge/washer: lift +0.30 m</span>
      </div>
    </div>
  );
};

const CrossSection: React.FC<{
  profile: Array<{ km: number; elev: number }>;
  waterMsl: number;
  doorstep: number;
  placeElev: number;
}> = ({ profile, waterMsl, doorstep, placeElev }) => {
  if (profile.length === 0) return null;
  const W = 280;
  const H = 70;
  const elevs = profile.map((p) => p.elev);
  const minE = Math.min(...elevs, waterMsl - 1);
  const maxE = Math.max(...elevs, waterMsl + 1, placeElev + doorstep + 0.5);
  const x = (km: number) => (km / Math.max(0.001, profile[profile.length - 1].km)) * W;
  const y = (e: number) => H - ((e - minE) / (maxE - minE)) * H;
  const path = profile.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.km).toFixed(1)},${y(p.elev).toFixed(1)}`).join(" ");
  const waterPath = `M0,${y(waterMsl)} L${W},${y(waterMsl)} L${W},${H} L0,${H} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded" style={{ background: "var(--panel)" }} role="img" aria-label="Elevation cross-section from river to doorstep">
      <path d={waterPath} fill="var(--water)" opacity={0.4} />
      <path d={path} fill="none" stroke="var(--accent)" strokeWidth={2} />
      <line x1={0} x2={W} y1={y(waterMsl)} y2={y(waterMsl)} stroke="var(--water)" strokeDasharray="4 3" />
    </svg>
  );
};

export default App;
