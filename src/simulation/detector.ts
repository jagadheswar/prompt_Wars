/**
 * Detector adapter.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * DROP-IN INTERFACE FOR A REAL MODEL (YOLOv8 / ONNX Runtime Web / TF.js)
 * ─────────────────────────────────────────────────────────────────────────────
 * Implement `DetectionModel` and pass it to `runInterpretation`. `detect()`
 * receives an RGBA ImageData of the rendered frame plus intrinsics and edge
 * settings, and returns pixel-space boxes in the same image coordinate system.
 *
 *   export const yoloModel: DetectionModel = {
 *     name: 'yolov8n-onnx',
 *     async load() { session = await ort.InferenceSession.create('/yolov8n.onnx'); },
 *     async detect(frame, ctx) {
 *       const tensor = preprocess(frame.imageData, ctx.intrinsics.width, ctx.intrinsics.height);
 *       const out = await session.run({ images: tensor });
 *       return postprocessNms(out, ctx.intrinsics, ctx.confidenceThreshold);
 *     },
 *   };
 *
 * The rest of the pipeline (georeferencing, damage, planning) is model-agnostic.
 * ─────────────────────────────────────────────────────────────────────────────
 */
import type { BBox, CameraIntrinsics, Detection, DetectedClass, Scenario, UavPose } from '../types';
import { EDGE_PRECISION_PENALTY, EDGE_RESOLUTION_FACTOR } from '../utils/constants';
import { frameCamera, intrinsicsFromConfig, projectGroundToPixel, type CameraFrame } from '../geo/camera';
import { enuToLatLon } from '../geo/geodesy';
import { gaussian, hashSeed, mulberry32, range, type Rng } from './random';

export interface DetectionModel {
  readonly name: string;
  detect(frame: FrameInput): Promise<RawDetection[]> | RawDetection[];
}

export interface FrameInput {
  imageData: ImageData | null;
  intrinsics: CameraIntrinsics;
  frame: number;
  frameIndex: number;
  edgeMode: boolean;
  confidenceThreshold: number;
  /** Extra context used by the built-in simulator; a real model ignores it. */
  scenario?: Scenario;
  pose?: UavPose;
}

export interface RawDetection {
  className: DetectedClass;
  bbox: BBox;
  confidence: number;
  objectId?: string;
}

/** The built-in deterministic simulator (no ML runtime required). */
export const simulatedDetector: DetectionModel = {
  name: 'simulated-uav-detector-v1',
  detect(input) {
    if (!input.scenario || !input.pose) return [];
    return simulateDetections({
      scenario: input.scenario,
      pose: input.pose,
      frameIndex: input.frameIndex,
      edgeMode: input.edgeMode,
      rng: frameRng(input.scenario.config.seed, input.frameIndex),
    });
  },
};

interface SimulateArgs {
  scenario: Scenario;
  pose: UavPose;
  frameIndex: number;
  edgeMode: boolean;
  rng: Rng;
}

/** Ground-truth-aware simulated detections with misses, jitter and false positives. */
export function simulateDetections(args: SimulateArgs): RawDetection[] {
  const { scenario, pose, frameIndex, edgeMode, rng } = args;
  const camera = intrinsicsFromConfig(scenario.config);
  const cam = frameCamera(pose.lat, pose.lon, pose.alt, pose.yaw, pose.pitch, pose.roll, scenario.origin);
  const effCamera: CameraIntrinsics = edgeMode
    ? { ...camera, width: Math.round(camera.width * EDGE_RESOLUTION_FACTOR), height: Math.round(camera.height * EDGE_RESOLUTION_FACTOR), fx: camera.fx * EDGE_RESOLUTION_FACTOR, fy: camera.fy * EDGE_RESOLUTION_FACTOR, cx: (camera.cx * EDGE_RESOLUTION_FACTOR), cy: (camera.cy * EDGE_RESOLUTION_FACTOR) }
    : camera;
  const out: RawDetection[] = [];

  for (const obj of scenario.objects) {
    const centre = projectGroundToPixel(obj.world, cam, effCamera, scenario.config.distortionK1);
    if (!centre) continue;
    const margin = 18;
    if (centre.x < margin || centre.x > effCamera.width - margin || centre.y < margin || centre.y > effCamera.height - margin) continue;

    const apparentWidth = projectGroundToPixel(
      { e: obj.world.e + obj.widthM / 2, n: obj.world.n },
      cam,
      effCamera,
      scenario.config.distortionK1,
    );
    const apparentHeight = projectGroundToPixel(
      { e: obj.world.e, n: obj.world.n + obj.heightM / 2 },
      cam,
      effCamera,
      scenario.config.distortionK1,
    );
    const w = Math.max(6, Math.abs((apparentWidth?.x ?? centre.x + 8) - centre.x) * 2);
    const h = Math.max(6, Math.abs((apparentHeight?.y ?? centre.y + 8) - centre.y) * 2);

    // Miss probability grows with altitude, distortion and edge-mode precision loss.
    const altitudePenalty = Math.min(0.4, Math.max(0, (scenario.config.altitude - 80) / 400));
    const missP = Math.min(0.7, 0.04 + altitudePenalty + (edgeMode ? 0.18 : 0) + (obj.className === 'Person' ? 0.12 : 0));
    if (rng() < missP) continue;

    const jitterPx = gaussian(rng, edgeMode ? 3.2 : 1.8);
    const jitterPy = gaussian(rng, edgeMode ? 3.2 : 1.8);
    const baseConfidence =
      obj.className === 'Person' ? 0.72 : obj.className === 'Building' ? 0.86 : obj.className === 'Vehicle' ? 0.81 : 0.68;
    const confidence = Math.min(0.99, Math.max(0.25, baseConfidence + gaussian(rng, edgeMode ? 0.1 : 0.06) - (edgeMode ? EDGE_PRECISION_PENALTY : 0)));

    out.push({
      className: obj.className,
      objectId: obj.id,
      confidence,
      bbox: {
        x: centre.x + jitterPx - w / 2,
        y: centre.y + jitterPy - h / 2,
        w,
        h,
      },
    });
  }

  // False positives: clutter (shadows, waves, debris) misclassified as objects.
  const fpCount = scenario.objects.length === 0
    ? 0
    : rng() < (edgeMode ? 0.55 : 0.3) ? 1 + Math.floor(rng() * (edgeMode ? 3 : 2)) : 0;
  for (let i = 0; i < fpCount; i += 1) {
    const cls: DetectedClass = pickClass(rng);
    out.push({
      className: cls,
      confidence: Math.min(0.62, range(rng, 0.26, 0.6)),
      bbox: {
        x: range(rng, 20, effCamera.width - 60),
        y: range(rng, 20, effCamera.height - 60),
        w: range(rng, 10, 55),
        h: range(rng, 10, 55),
      },
    });
  }
  void frameIndex;
  return out;
}

function pickClass(rng: Rng): DetectedClass {
  const classes: DetectedClass[] = ['Person', 'Vehicle', 'Building', 'Affected Area'];
  return classes[Math.floor(rng() * classes.length)];
}

/** Deterministic per-frame RNG so a given frame always gives the same detections. */
export function frameRng(seed: number, frameIndex: number): Rng {
  return mulberry32(hashSeed(`${seed}-frame-${frameIndex}`));
}

/** Convert a raw detection into the shared Detection shape. */
export function toDetection(raw: RawDetection, frame: number, timestampSec: number): Detection {
  return {
    id: `D-${String(frame).padStart(2, '0')}-${Math.round(Math.abs(raw.bbox.x * 7 + raw.bbox.y * 13))}-${raw.className[0]}`,
    className: raw.className,
    confidence: Number(raw.confidence.toFixed(3)),
    bbox: {
      x: Number(raw.bbox.x.toFixed(1)),
      y: Number(raw.bbox.y.toFixed(1)),
      w: Number(raw.bbox.w.toFixed(1)),
      h: Number(raw.bbox.h.toFixed(1)),
    },
    frame,
    timestampSec: Number(timestampSec.toFixed(2)),
    objectId: raw.objectId,
  };
}

/** Map a simulated false positive to a deterministic synthetic ground location. */
export function falsePositiveWorld(scenario: Scenario, detection: Detection): { e: number; n: number } {
  const rng = mulberry32(hashSeed(`${scenario.config.seed}-fp-${detection.id}`));
  return {
    e: range(rng, -scenario.areaSideM / 2, scenario.areaSideM / 2),
    n: range(rng, -scenario.areaSideM / 2, scenario.areaSideM / 2),
  };
}

export function worldToLatLon(scenario: Scenario, e: number, n: number) {
  return enuToLatLon(scenario.origin, e, n);
}

export function cameraForFrame(scenario: Scenario, pose: UavPose): CameraFrame {
  return frameCamera(pose.lat, pose.lon, pose.alt, pose.yaw, pose.pitch, pose.roll, scenario.origin);
}
