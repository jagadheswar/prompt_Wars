# Disaster Response Command — Automated Flood Assessment for Guwahati, India

A **single-page operations dashboard** where eight specialised agents continuously cooperate on
one shared context: satellite/radar feeds → detections → georeferencing → damage → spatial
reasoning → prioritisation → response plan → safety checks.

The dashboard is **fully automatic**: it starts the first assessment on load and refreshes it
every 60 seconds. **There are no inputs, sliders, presets or buttons to configure anything** —
only navigation and a report download. The map uses real OpenStreetMap tiles for Guwahati,
Assam, overlaid with AI detections; live GPS, the UAV feed, damage, priority areas and rescue
routes update on their own. If the browser grants location access, the device GPS fix is used;
otherwise a live UAV telemetry feed is shown.

Everything runs client-side. No API key, cloud service or paid data feed is required. If
`VITE_GEMINI_API_KEY` is present, agents optionally use Gemini for natural-language
explanations; otherwise deterministic templates are used.

```bash
npm install
npm run dev          # open the URL printed by Vite (often http://localhost:5174 if 5173 is busy)
npm test             # Vitest unit + integration tests
npm run build        # typecheck + production bundle
```

Open the site and wait a few seconds — the first live assessment completes automatically.

---

## Architecture

```mermaid
flowchart TD
  UI[React + Tailwind mission-control UI] --> STORE[Zustand store<br/>scenario · results · statuses]
  STORE --> GEN[Deterministic generator<br/>seed → ground truth + UAV flight]
  GEN --> COORD[Pipeline coordinator<br/>shared context + message bus]
  COORD --> A1[1 Data Fusion]
  A1 --> A2[2 Image Interpretation<br/>DetectionModel adapter]
  A2 --> A3[3 Georeferencing<br/>pinhole camera + ENU/WGS84]
  A3 --> A4[4 Damage Analysis]
  A4 --> A5[5 Spatial Reasoning<br/>road graph + A*]
  A5 --> A6[6 Prioritisation<br/>weighted risk score]
  A6 --> A7[7 Response Planning<br/>greedy allocation + routes]
  A7 --> A8[8 Risk & Problem Checker]
  A8 --> OUT[Tables · Charts · Map · Exports]
  A6 -. fixed response weights .-> A7
  GPS[Live GPS + device location] --> MAP[Real OSM basemap]
  EXPL[Explanation provider<br/>Gemini if key, else templates] --> COORD
```

Folder layout:

```
src/
  agents/      common Agent interface, 8 agents, coordinator, explanation provider
  geo/         pure math: camera projection, distortion, geodesy, routing
  simulation/  seeded PRNG, generator, detector adapter, canvas/imagery renderer
  store/       Zustand application state
  components/  top bar, panels, map, video, console, bottom tabs, charts
  utils/       constants, statistics, exports, validation summary
  tests/       Vitest suites
sample_data/   demo scenario JSON
artifacts/     screenshots + downloads captured during verification
scripts/       verify.mjs (Playwright browser E2E)
```

---

## Agents

| # | Agent | Responsibility | Key output |
|---|-------|----------------|------------|
| 1 | Data Fusion | Combines multi-source / multi-temporal inputs; flags gaps and conflicts | Source inventory, gaps, quality |
| 2 | Image Interpretation | Runs the detection pipeline on sampled frames, with realistic misses, jitter and false positives | Pixel-space boxes + confidence |
| 3 | Georeferencing | Back-projects each box centre through camera intrinsics, undistorts k1, applies yaw/pitch/roll, intersects the ground plane, converts ENU → WGS84; injects GNSS/attitude noise | Lat/lon + per-object error |
| 4 | Damage Analysis | Classifies buildings (No/Minor/Major/Destroyed) and roads (Passable/Degraded/Blocked) from before/after change scores; estimates flooded area and affected population | Damage report |
| 5 | Spatial Reasoning | Builds a road graph, finds nearest facilities, computes travel times, reroutes around blocked segments, scores accessibility and flags isolated zones | Graph + zone accessibility |
| 6 | Prioritisation | Explainable risk = `100 × Σ(normalised component × normalised weight)` over damage, population, vulnerability, accessibility difficulty and detected persons | Ranked zones + breakdown |
| 7 | Response Planning | Greedy resource-to-zone assignment (boats for water, ambulances for casualties, teams for collapse), Dijkstra/A* routes, ETA and human-readable reasons | Ranked deployment plan |
| 8 | Risk & Problem Checker | Critics low confidence, GNSS drift, georeferencing > 10 m, insufficient resources, isolated zones, data gaps and false positives | **Risk Report** with severity/cause/fix |

Every agent implements:

```ts
interface Agent<K extends AgentId> {
  readonly id: K;
  inputs(context: PipelineContext): string[];
  run(context: PipelineContext): Promise<{ output; explanation; confidence }>;
}
```

The coordinator passes one shared context, records inputs/explanations/confidence and logs
messages between agents. The console shows each card's status, "Why?" explanation and output
summary, plus the inter-agent message bus.

---

## Georeferencing (real math)

For a pixel `(u, v)`:

1. Normalise: `xₙ = (u − cₓ)/fₓ`, `yₙ = (v − cᵧ)/fᵧ`, with
   `fₓ = f·W/sensorWidth`, `fᵧ = f·H/sensorHeight`.
2. Undistort radially: solve `x_d = xₙ(1 + k₁r²)` iteratively.
3. Rotate the camera ray into ENU: `R = Rz(yaw)·Ry(pitch)·Rx(roll)·diag(1,−1,−1)`.
4. Intersect the flat ground plane: `P = C + (−Cᵤ/dᵤ)·d`.
5. Convert ENU metres to WGS84 using meridian radius `M` and prime-vertical radius `N`.

Ground truth is stored in ENU and lat/lon; injected GNSS (metres) and attitude (degrees)
noise are applied only to the estimate, so the measured error is meaningful. The
**Georeferencing Accuracy** tab shows mean, median, RMSE, P90, a histogram, estimated-vs-true
scatter and sweeps of mean error against altitude and GNSS noise, with a PASS/FAIL badge
against the **≤ 10 m mean error** target.

---

## Plugging in real models and real data

**Detector.** `src/simulation/detector.ts` defines `DetectionModel`:

```ts
export interface DetectionModel {
  readonly name: string;
  detect(frame: FrameInput): Promise<RawDetection[]> | RawDetection[];
}
```

`FrameInput` carries the RGBA `ImageData`, camera intrinsics, frame index, edge-mode flags
and a confidence threshold. Implement `detect()` with ONNX Runtime Web (YOLOv8n) or
TensorFlow.js, then pass your model into `createInterpretationAgent(myModel)` in
`src/agents/coordinator.ts`. Nothing downstream changes. See the detailed adapter comments
in that file.

**Imagery.** Replace `generateSatelliteImage()` with georeferenced GeoTIFF/COG tiles from
Sentinel-2 or ISRO Bhuvan; keep the before/after temporal pairing and feed change scores
into the Damage Analysis agent.

**Roads.** Replace the synthetic grid in `generateScenario()` with OSM ways (overpass or a
local `.osm`/GeoJSON extract), preserving `from`, `to`, `lengthM` and `condition`.

**Population.** Swap the synthetic zone population for WorldPop raster sums clipped to each
zone polygon; keep `zone.population` and `zone.affectedPopulation`.

**Facilities.** Load hospitals/shelters from OSM `amenity=hospital|shelter` or a government
registry into the `Facility[]` array.

---

## Edge readiness / Jetson deployment

The **Edge Mode** toggle simulates a Jetson-class profile: half-resolution frames,
1-in-2 frame skipping, FP16 precision penalty and reduced reported memory. Telemetry shows
FPS, per-stage latency (from agent timings) and estimated memory.

Deployment plan for a Jetson Orin/Nano class embedded GPU:

1. Export the detector to ONNX (`yolov8n.onnx`) and build a TensorRT engine with FP16
   precision (`trtexec --onnx=... --fp16 --workspace=2048`).
2. Run the detector in a C++/Python service with DeepStream or Triton Inference Server;
   publish boxes over a local ZeroMQ/ROS 2 topic.
3. Keep georeferencing, graph routing and risk scoring as small deterministic C++/Rust or
   TypeScript workers — they require only a few KB of state and no GPU.
4. Stream 720p UAV frames via GStreamer/RTSP; apply hardware JPEG decode (NVDEC) and skip
   frames when inference latency exceeds the frame budget.
5. Cache road graph, facility registry and DEM in local storage for fully offline operation;
   synchronise only the compact JSON plan when a link becomes available.

---

## Evaluation method

- Determinism: mulberry32 PRNG seeded by `config.seed`; identical inputs → identical output.
- Ground truth: every object has a known ENU position and lat/lon.
- Error: haversine distance between estimated and true position for each matched detection.
- Metrics: mean, median, RMSE, P90, max; PASS when mean ≤ 10 m.
- Ablation sweeps: vary altitude and GNSS noise while holding the other constant.

The **System health** tab reports live QA checks and connected data sources. Unit tests and
build checks are run with `npm test` / `npm run build`; screenshots are stored in `artifacts/`.

---

## Sample data

`sample_data/demo_scenario.json` contains a full `ScenarioConfig` (severe flood in Guwahati).
The app uses the built-in default configuration automatically; the JSON is a reference for
developers who want to change the underlying scenario in code.

---

## Accessibility

The operator interface has no editable inputs: only navigation tabs and a report download
button. Tabs use `role`/`aria-selected` wiring, focus rings are visible, tables are semantic and
the dark palette is contrast-conscious. The layout stacks to a single column on narrow
viewports.
