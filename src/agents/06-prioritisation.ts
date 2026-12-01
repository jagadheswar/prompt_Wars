import type { Agent, AgentResult } from './types';
import type { PipelineContext, PrioritisationOutput, ZoneRisk } from '../types';
import { normaliseWeights } from '../utils/stats';

const LABELS = {
  damage: 'Damage severity',
  population: 'Population exposed',
  vulnerability: 'Vulnerability',
  accessibility: 'Accessibility difficulty',
  persons: 'Detected persons',
} as const;

/** Pure, reusable risk formula: 100 × Σ(normalised component × normalised weight). */
export function computeZoneRisk(
  raw: Record<keyof typeof LABELS, number>,
  weights: PrioritisationOutput['weights'],
  zoneId: string,
  personsDetected: number,
): ZoneRisk {
  const w = normaliseWeights(weights);
  const breakdown = (Object.keys(LABELS) as (keyof typeof LABELS)[]).map((key) => {
    const value = Math.min(1, Math.max(0, raw[key]));
    return { key, label: LABELS[key], raw: value, weighted: value * w[key] };
  });
  const score = Number((100 * breakdown.reduce((s, b) => s + b.weighted, 0)).toFixed(1));
  const dominant = [...breakdown].sort((a, b) => b.weighted - a.weighted)[0];
  return {
    zoneId,
    score,
    breakdown,
    personsDetected,
    dominantDriver: dominant?.label ?? 'unknown',
  };
}

export const prioritisationAgent: Agent<'prioritisation'> = {
  id: 'prioritisation',
  title: 'Prioritisation Agent',
  inputs: (c) => [
    `${c.scenario.zones.length} zones, ${c.results.georeferencing?.detections.length ?? 0} georeferenced detections`,
    `Weights: ${Object.entries(c.weights).map(([k, v]) => `${k}=${v}`).join(', ')}`,
  ],
  async run(context: PipelineContext): Promise<AgentResult<'prioritisation'>> {
    const weights = normaliseWeights(context.weights);
    const detections = context.results.georeferencing?.detections ?? [];
    const buildings = context.results.damage?.buildings ?? context.scenario.buildings;
    const spatialZones = context.results.spatial?.zones ?? [];
    const maxAffected = Math.max(1, ...context.scenario.zones.map((z) => z.affectedPopulation));
    const personsByZone = new Map<string, number>();
    detections
      .filter((d) => d.className === 'Person')
      .forEach((d) => personsByZone.set(d.zoneId ?? 'Z11', (personsByZone.get(d.zoneId ?? 'Z11') ?? 0) + 1));
    const maxPersons = Math.max(1, ...personsByZone.values());

    const zones: ZoneRisk[] = context.scenario.zones.map((zone) => {
      const zoneBuildings = buildings.filter((b) => b.zoneId === zone.id);
      const damageRaw = zoneBuildings.length
        ? zoneBuildings.reduce((s, b) => s + b.changeScore, 0) / zoneBuildings.length
        : zone.vulnerability * (context.config.severity / 10);
      const spatial = spatialZones.find((z) => z.zoneId === zone.id);
      const personsDetected = personsByZone.get(zone.id) ?? 0;
      return computeZoneRisk(
        {
          damage: damageRaw,
          population: zone.affectedPopulation / maxAffected,
          vulnerability: zone.vulnerability,
          accessibility: spatial ? 1 - spatial.accessibility : 0.5,
          persons: personsDetected / maxPersons,
        },
        weights,
        zone.id,
        personsDetected,
      );
    }).sort((a, b) => b.score - a.score);

    const output: PrioritisationOutput = { zones, weights };
    const explanation = await context.explanation('prioritisation', {
      zones: zones.length,
      top: zones[0]?.zoneId ?? 'none',
      topScore: zones[0]?.score.toFixed(1) ?? '0',
    });
    return { output, explanation, confidence: 0.93 };
  },
};
