# BanjirFlow — Klang Valley Flood Simulator

Hyper-local 3D monsoon flood & doorstep breach simulator for Malaysian households. Pick your address, drag the water-rise slider, see exactly when water breaches **your** doorstep — and get the exact defence plan: barrier spec, sandbag BOM, appliance lift checklist, and evacuation route to the nearest PPS.

Built for the **ILMUcode Jom Bina** hackathon (ATOX × TAMAPUSC Malaysia AI Hackathon 2026) — Hi3D Special Track × Climate Resilience & Circular Cities × Smart Mobility & Campus Life.

## Quick start

```bash
cd banjirflow
npm install
npm run dev        # http://localhost:5173
npm run build      # tsc --noEmit + vite build → dist/
```

## Features

- **3D Klang Valley terrain** — procedural heightfield with real river corridors (Sg. Klang, Gombak, Langat, Keroh, Jelok), Titiwangsa ridge, coastal plain; pin elevations anchored to declared ground heights.
- **Doorstep breach mode** — pin-ring + banner flip when water crosses your doorstep height; depth reported in cm above doorstep.
- **Live data** — Open-Meteo rain (no key, CORS-open) drives animated 3D rain; king-tide multiplier for Port Klang backflow.
- **72h timeline** — sky/sun cycle + rain intensity scrub.
- **Replay library** — Dec 2021 Sri Muda, Mar 2022 Kuchai Lama, Oct 2024 Kajang reconstructions.
- **Defence outputs** — barrier height spec (+20cm freeboard), 3-entry sandbag/polythene BOM, appliance lift levels, elevation cross-section (river → longkang → doorstep → PPS).
- **Craft** — 3 looks (tactical/hacker/paper), WCAG AA high-contrast mode, `prefers-reduced-motion`, deep-link state sharing (`?pin=&water=&look=&shot=`).

## Privacy

Stateless by design: no accounts, no analytics, no server-side storage of user input. Address pins are preset locations, not collected data.

## Credits (third-party components)

- [Three.js](https://threejs.org) (MIT) — 3D rendering
- [React](https://react.dev) + [Vite](https://vitejs.dev) (MIT) — UI framework & build
- [Tailwind CSS](https://tailwindcss.com) (MIT) — styling
- [Open-Meteo](https://open-meteo.com) (CC BY 4.0) — live precipitation forecasts
- JPS Malaysia **Public InfoBanjir** (publicinfobanjir.water.gov.my) — river gauge reference data (static fallback set; live proxy planned)
- [lucide-react](https://lucide.dev) (ISC) — icons
- Substantial code written with **ILMUcode** (ILMU GLM) under team direction; planning and ideation docs by the team.

## Team

- @idrisharis12 (Idris) — lead, 3D engine, deployment
- @NurNabihahMirza (Nabihah) — backend, live-data proxies, Hi3D assets
- @Nexoxeus (Haidah) — frontend UX, demo video
- @effahanifkrz (Hani) — design, user research & Real User proof

## License

MIT (see repo root).
