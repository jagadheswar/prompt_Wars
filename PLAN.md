# Implementation Plan — Agentic AI Disaster Assessment & Emergency Response

## Goal
A single-page, offline-capable mission-control dashboard where 8 deterministic AI agents
transform generated disaster inputs into detections, georeferencing, damage, risk,
prioritisation, resource deployment and a QA risk report.

## Architecture
```
src/
  agents/      common Agent interface + 8 agents + coordinator (message bus)
  geo/         pure math: pinhole camera projection, distortion, ENU<->lat/lon, haversine,
               road graph + Dijkstra/A*, sweep utilities
  simulation/  seeded PRNG, scenario generator (ground truth), synthetic scene model,
               detector adapter interface + simulated detector, before/after change fields
  store/       Zustand store (scenario, pipeline state, results, UI state)
  components/  TopBar, ScenarioPanel, VideoCanvas, MapPanel, AgentConsole,
               BottomTabs (+ 6 tab views), RiskReport, Charts, ExportMenu, EdgeControls
  utils/       exports (GeoJSON/CSV/JSON/HTML print), formatting, stats, constants
  tests/       Vitest unit + integration tests
sample_data/   pre-generated demo scenario JSON + README
artifacts/     screenshots / recordings produced during verification
```

## Phase 1 — Foundation
1. Scaffold Vite + React + TS, Tailwind, Leaflet, Zustand, Recharts, Vitest.
2. Define domain types (Scenario, Detection, Zone, RoadGraph, AgentResult, PipelineContext...).
3. Implement constants + seeded RNG + deterministic generator with ground truth.

## Phase 2 — Core math & agents
4. Implement pure geo math with documented formulas (camera intrinsics, radial distortion,
   pose rotation yaw/pitch/roll, ray-plane intersection, ENU→geodetic, haversine).
5. Implement road graph + routing (Dijkstra/A*, blocked-edge avoidance).
6. Implement 8 agents behind a common `Agent` interface + coordinator logging messages.
7. Implement LLM explanation adapter (Gemini optional, template fallback, no key needed).

## Phase 3 — UI
8. Build dark mission-control single-page layout (top bar, left/centre/right, bottom tabs).
9. Canvas synthetic UAV scene with animation, bbox overlays, scrub controls, WebM recording.
10. Leaflet map: before/after slider, polygons, markers, roads, facilities, heat layer, routes.
11. Agent console with statuses, inputs/outputs, confidence, "Why?" explanations.
12. Bottom tabs: Detections, Damage, Priority Zones, Resource Plan, Geo Accuracy, Test & Validation.
13. Edge Mode toggle, stats (FPS/latency/memory), exports menu, Load Demo Scenario button.

## Phase 4 — Verification
14. Write Vitest tests: nadir camera centre→GNSS, haversine, routing avoids blocked roads,
    risk weights sum to 1, generator determinism, GeoJSON schema validity.
15. `npm run build` + `npm test`.
16. Run dev server and verify in a real browser (all presets, sliders, full pipeline,
    tabs, exports, edge cases, mobile viewport). Capture screenshots/recordings.
17. Fix all failures, re-run tests/build, write README and Test & Validation summary.

## Key design decisions
- **Determinism:** mulberry32 PRNG seeded by scenario seed; all simulation is pure functions.
- **Real georeferencing:** pixel → normalized camera coords → distortion → camera ray →
  ECEF-ish local rotation by yaw/pitch/roll → intersect z=0 ground plane → ENU → lat/lon.
  Ground truth uses the *undisturbed* pose; injected GNSS/attitude noise affects estimates,
  which is exactly what the accuracy evaluation measures.
- **Drop-in detector:** `DetectionModel` interface (`detect(frame, params) => RawDetection[]`);
  simulated implementation can be swapped for YOLO/ONNX later.
- **No API required:** template explanations by default; Gemini used only when key present.
- **Accessibility:** semantic buttons, ARIA labels, focus rings, contrast-safe palette,
  keyboard-operable controls (sliders/selects/tabs are native inputs).
