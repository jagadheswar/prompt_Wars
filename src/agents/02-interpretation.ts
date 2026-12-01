import type { Agent, AgentResult } from './types';
import type { InterpretationOutput, PipelineContext } from '../types';
import { intrinsicsFromConfig } from '../geo/camera';
import { DetectionModel, frameRng, simulatedDetector, toDetection, type RawDetection } from '../simulation/detector';
import { EDGE_FRAME_SKIP } from '../utils/constants';

const CONFIDENCE_THRESHOLD = 0.28;

/** Real models can be injected here without touching the coordinator. */
export function createInterpretationAgent(model: DetectionModel = simulatedDetector): Agent<'interpretation'> {
  return {
    id: 'interpretation',
    title: 'Image Interpretation Agent',
    inputs: (c) => [
      `${c.scenario.frames.length} UAV frames @ ${c.scenario.frameRate} fps`,
      `${c.edgeMode ? 'edge mode: reduced resolution + frame skip' : 'full resolution'}`,
      `Detector: ${model.name}`,
    ],
    async run(context: PipelineContext): Promise<AgentResult<'interpretation'>> {
      // Full mode detects on every frame; edge mode simulates frame skipping.
      const stride = context.edgeMode ? EDGE_FRAME_SKIP : 1;
      const frames = context.scenario.frames.filter((_, i) => i % stride === 0);
      const camera = intrinsicsFromConfig(context.config);
      const detections = [];
      for (let i = 0; i < frames.length; i += 1) {
        const pose = frames[i];
        const frameIndex = context.scenario.frames.indexOf(pose);
        const inputs = {
          imageData: null as ImageData | null,
          intrinsics: camera,
          frame: frameIndex,
          frameIndex,
          edgeMode: context.edgeMode,
          confidenceThreshold: CONFIDENCE_THRESHOLD,
          scenario: context.scenario,
          pose,
        };
        const raws: RawDetection[] = await model.detect(inputs);
        for (const raw of raws) {
          if (raw.confidence < CONFIDENCE_THRESHOLD) continue;
          detections.push(toDetection(raw, frameIndex, frameIndex / context.scenario.frameRate));
        }
      }
      const detectedIds = new Set(detections.map((d) => d.objectId).filter(Boolean));
      const missed = context.scenario.objects.filter((o) => !detectedIds.has(o.id)).length;
      const falsePositives = detections.filter((d) => !d.objectId).length;
      const meanConfidence = detections.length
        ? detections.reduce((s, d) => s + d.confidence, 0) / detections.length
        : 0;
      const output: InterpretationOutput = {
        detections,
        framesSampled: frames.length,
        trueObjects: context.scenario.objects.length,
        missed,
        falsePositives,
        meanConfidence,
      };
      const explanation = await context.explanation('interpretation', {
        frames: frames.length,
        detections: detections.length,
        confidence: meanConfidence.toFixed(2),
        missed,
        falsePositives,
      });
      return { output, explanation, confidence: Math.min(0.99, meanConfidence) };
    },
  };
}

/** Exported so tests can verify the seeded frame RNG remains deterministic. */
export { frameRng };
