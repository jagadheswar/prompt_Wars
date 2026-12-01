/**
 * Optional natural-language explanation provider.
 * Without VITE_GEMINI_API_KEY every explanation is a deterministic template,
 * so the app is fully functional offline and in demo environments.
 */
import type { PipelineContext } from '../types';

const API_KEY = (import.meta.env?.VITE_GEMINI_API_KEY as string | undefined) ?? '';
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';

const TEMPLATES: Record<string, (f: Record<string, string | number>) => string> = {
  fusion: (f) =>
    `Fused ${f.sources} input streams (${f.available} available). ${f.gaps === 0 ? 'No data gaps detected.' : `${f.gaps} gap(s) flagged, which may reduce downstream confidence.`} Fusion quality is ${f.quality}.`,
  interpretation: (f) =>
    `Sampled ${f.frames} UAV frames and produced ${f.detections} detections at ${f.confidence} mean confidence. ${f.missed} true objects were missed and ${f.falsePositives} likely false positives were retained.`,
  georeferencing: (f) =>
    `Each box centre was back-projected through the camera intrinsics (fx, fy, cx, cy), corrected for radial distortion k1, rotated by yaw/pitch/roll, intersected with the ground plane and converted ENU→WGS84. Mean error ${f.mean} m against ${f.count} ground-truth objects (RMSE ${f.rmse} m, P90 ${f.p90} m) with ${f.noise} m injected GNSS noise.`,
  damage: (f) =>
    `Before/after change scores classified ${f.buildings} buildings (${f.destroyed} destroyed) and ${f.roads} road segments (${f.blocked} blocked). Estimated inundated/damaged footprint ${f.area} km² affecting about ${f.people} people.`,
  spatial: (f) =>
    `Built a ${f.nodes}-node road graph with ${f.edges} traversable edges. ${f.isolated} zone(s) have no route to a facility after removing blocked roads; mean accessibility is ${f.accessibility}.`,
  prioritisation: (f) =>
    `Risk score = 100 × Σ(normalised component × weight). ${f.zones} zones scored; highest is ${f.top} at ${f.topScore}. Weights are normalised to sum to 1.00 so scores remain comparable when sliders move.`,
  planning: (f) =>
    `Greedy allocation of ${f.units} available units across ${f.zones} priority zones produced ${f.allocations} ranked deployments. ${f.unmet} zone(s) could not be fully served; total planned travel ${f.distance} km.`,
  qa: (f) =>
    `Checked detection confidence, GNSS drift, georeferencing error, resource sufficiency, route isolation and data gaps. Found ${f.risks} risk(s) and the overall verdict is ${f.verdict}.`,
};

export function templateExplanation(key: string, facts: Record<string, string | number>): string {
  return TEMPLATES[key]?.(facts) ?? `Agent ${key} completed with the recorded outputs.`;
}

/** Explanation function injected into every agent via PipelineContext. */
export function makeExplainer(): PipelineContext['explanation'] {
  if (!API_KEY) return async (key, facts) => templateExplanation(key, facts);
  return async (key, facts) => {
    try {
      const response = await fetch(`${GEMINI_URL}?key=${API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: {
            parts: {
              text: `You are an emergency-response analyst. In one or two sentences explain this agent result to a responder. Key=${key}. Facts=${JSON.stringify(facts)}. Be precise and do not invent numbers.`,
            },
          },
          generationConfig: { temperature: 0.2, maxOutputTokens: 120 },
        }),
      });
      if (!response.ok) return templateExplanation(key, facts);
      const json = (await response.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
      return json.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || templateExplanation(key, facts);
    } catch {
      return templateExplanation(key, facts);
    }
  };
}
