import type { Agent, AgentResult } from './types';
import type { Detection, GeorefOutput, LatLon, PipelineContext, SweepPoint } from '../types';
import { frameCamera, intrinsicsFromConfig, pixelToLatLon } from '../geo/camera';
import { haversine, pointInPolygon } from '../geo/geodesy';
import { gaussian, hashSeed, mulberry32 } from '../simulation/random';
import { errorStats } from '../utils/stats';
import { GEOREF_PASS_THRESHOLD_M } from '../utils/constants';

interface NoiseModel {
  gnssM: number;
  attitudeDeg: number;
  altitudeFactor: number;
}

function noisyCamera(
  context: PipelineContext,
  frameIndex: number,
  detectionId: string,
  noise: NoiseModel,
  altitudeOverride?: number,
) {
  const pose = context.scenario.frames[frameIndex];
  const rng = mulberry32(hashSeed(`${context.config.seed}-geo-${detectionId}`));
  const alt = altitudeOverride ?? pose.alt * noise.altitudeFactor;
  return frameCamera(
    pose.lat + gaussian(rng, noise.gnssM) / 111_320,
    pose.lon + gaussian(rng, noise.gnssM) / (111_320 * Math.cos((pose.lat * Math.PI) / 180)),
    alt + gaussian(rng, noise.gnssM * 0.25),
    pose.yaw + (gaussian(rng, noise.attitudeDeg) * Math.PI) / 180,
    pose.pitch + (gaussian(rng, noise.attitudeDeg) * Math.PI) / 180,
    pose.roll + (gaussian(rng, noise.attitudeDeg) * Math.PI) / 180,
    context.scenario.origin,
  );
}

function geolocate(
  context: PipelineContext,
  d: Detection,
  noise: NoiseModel,
  altitudeOverride?: number,
): LatLon | null {
  const camera = intrinsicsFromConfig(context.config);
  const cam = noisyCamera(context, d.frame, d.id, noise, altitudeOverride);
  const u = d.bbox.x + d.bbox.w / 2;
  const v = d.bbox.y + d.bbox.h / 2;
  return pixelToLatLon(u, v, cam, camera, context.config.distortionK1, context.scenario.origin);
}

export const georeferencingAgent: Agent<'georeferencing'> = {
  id: 'georeferencing',
  title: 'Georeferencing Agent',
  inputs: (c) => [
    `${c.results.interpretation?.detections.length ?? 0} pixel detections`,
    `fx/fy from ${c.config.focalLength} mm lens, k1=${c.config.distortionK1}`,
    `${c.config.gnssNoise} m GNSS noise, ${c.config.yaw}/${c.config.pitch}/${c.config.roll}° attitude`,
  ],
  async run(context: PipelineContext): Promise<AgentResult<'georeferencing'>> {
    const detections = context.results.interpretation?.detections ?? [];
    const baseNoise: NoiseModel = {
      gnssM: context.config.gnssNoise,
      attitudeDeg: Math.min(6, 0.12 * context.config.gnssNoise + 0.3),
      altitudeFactor: 1,
    };
    const objects = new Map(context.scenario.objects.map((o) => [o.id, o]));
    const truthById = new Map(context.scenario.zones.map((z) => [z.id, z]));
    void truthById;

    const errors: number[] = [];
    const scatter: GeorefOutput['scatter'] = [];
    const geolocated = detections.map((d) => {
      const ll = geolocate(context, d, baseNoise);
      const out: Detection = { ...d, lat: ll?.lat, lon: ll?.lon };
      if (ll) {
        const truthObject = d.objectId ? objects.get(d.objectId) : undefined;
        if (truthObject) {
          const error = haversine(ll, { lat: truthObject.lat, lon: truthObject.lon });
          out.estimatedErrorM = Number(error.toFixed(3));
          errors.push(error);
          scatter.push({
            id: d.id,
            estimated: ll,
            truth: { lat: truthObject.lat, lon: truthObject.lon },
            errorM: error,
          });
        } else {
          // False positive: synthetic but deterministic location for map display.
          const fpWorld = { e: d.bbox.x * 3 - context.scenario.areaSideM / 2, n: d.bbox.y * 3 - context.scenario.areaSideM / 2 };
          out.zoneId = zoneForPoint(context, fpWorld.e, fpWorld.n);
        }
      }
      const truth = d.objectId ? objects.get(d.objectId) : undefined;
      out.zoneId = truth?.zoneId ?? out.zoneId ?? zoneForPoint(context, 0, 0);
      out.damageLevel = truth?.damageLevel ?? (d.className === 'Affected Area' ? 'Major' : 'No');
      return out;
    });

    const stats = errorStats(errors, GEOREF_PASS_THRESHOLD_M);
    const binEdges = [2, 5, 10, 20, Infinity];
    const binLabels = ['0–2 m', '2–5 m', '5–10 m', '10–20 m', '20 m+'];
    const histogram = binLabels.map((bin, i) => ({
      bin,
      count: errors.filter((e) => e >= (i === 0 ? 0 : binEdges[i - 1]) && e < binEdges[i]).length,
    }));

    const sample = geolocated.filter((d) => d.estimatedErrorM !== undefined).slice(0, 40);
    const sweep = (
      values: number[],
      makeNoise: (value: number) => NoiseModel,
      altitudeOverride: (value: number, noise: NoiseModel) => number | undefined,
    ): SweepPoint[] =>
      values.map((value) => {
        const noise = makeNoise(value);
        const errs: number[] = [];
        for (const d of sample) {
          const ll = geolocate(context, d, noise, altitudeOverride(value, noise));
          const truth = objects.get(d.objectId ?? '');
          if (ll && truth) errs.push(haversine(ll, { lat: truth.lat, lon: truth.lon }));
        }
        return { value, meanError: Number((errs.reduce((s, e) => s + e, 0) / Math.max(1, errs.length)).toFixed(2)) };
      });

    const altitudes = [0.5, 0.75, 1, 1.3, 1.6].map((f) => Math.round(context.config.altitude * f));
    const gnssValues = [0, 0.5, 1, 1.5, 2].map((f) => Number((context.config.gnssNoise * f).toFixed(1)));
    const altitudeSweep = sweep(altitudes, () => ({ ...baseNoise, gnssM: context.config.gnssNoise, attitudeDeg: baseNoise.attitudeDeg, altitudeFactor: 1 }), (v) => v);
    const gnssSweep = sweep(gnssValues, (v) => ({ ...baseNoise, gnssM: v, attitudeDeg: Math.min(6, 0.12 * v + 0.3) }), () => undefined);

    const output: GeorefOutput = {
      detections: geolocated,
      stats,
      histogram,
      scatter,
      altitudeSweep,
      gnssSweep,
      attitudeNoiseDeg: baseNoise.attitudeDeg,
      gnssNoiseM: baseNoise.gnssM,
    };
    const explanation = await context.explanation('georeferencing', {
      count: stats.count,
      mean: stats.mean.toFixed(2),
      rmse: stats.rmse.toFixed(2),
      p90: stats.p90.toFixed(2),
      noise: context.config.gnssNoise,
    });
    const confidence = stats.count === 0 ? 0.5 : Math.min(0.99, 1 / (1 + stats.mean / 10));
    return { output, explanation, confidence };
  },
};

function zoneForPoint(context: PipelineContext, e: number, n: number): string {
  const zone = context.scenario.zones.find(
    (z) => e >= z.bounds.minE && e <= z.bounds.maxE && n >= z.bounds.minN && n <= z.bounds.maxN,
  );
  return zone?.id ?? context.scenario.zones[0]?.id ?? 'Z11';
}

/** Used by the QA agent and the map overlay. */
export function truthPolygonContains(context: PipelineContext, e: number, n: number): boolean {
  return pointInPolygon({ e, n }, context.scenario.floodedPolygon);
}
