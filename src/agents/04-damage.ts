import type { Agent, AgentResult } from './types';
import type { DamageOutput, DamageLevel, PipelineContext, RoadSegment } from '../types';
import { polygonArea } from '../geo/geodesy';

export const damageAgent: Agent<'damage'> = {
  id: 'damage',
  title: 'Damage Analysis Agent',
  inputs: (c) => [
    `${c.scenario.buildings.length} buildings with before/after change scores`,
    `${c.scenario.roads.length} road segments`,
    `${c.config.satelliteAfter ? 'post-event imagery' : 'no post-event imagery'}`,
  ],
  async run(context: PipelineContext): Promise<AgentResult<'damage'>> {
    const c = context.config;
    const imageryPenalty = c.satelliteAfter ? 0 : 0.18;
    const buildings = context.scenario.buildings.map((b) => ({
      ...b,
      changeScore: Math.min(1, b.changeScore + imageryPenalty),
      damageLevel: imageryPenalty ? escalate(b.damageLevel) : b.damageLevel,
    }));
    const roads: RoadSegment[] = context.scenario.roads.map((r) => ({
      ...r,
      changeScore: Math.min(1, r.changeScore + imageryPenalty),
      condition: c.roadNetwork ? r.condition : 'Degraded',
    }));
    const counts: Record<DamageLevel, number> = { No: 0, Minor: 0, Major: 0, Destroyed: 0 };
    buildings.forEach((b) => { counts[b.damageLevel] += 1; });
    const floodedAreaM2 = polygonArea(context.scenario.floodedPolygon);
    const affectedPopulation = context.scenario.zones.reduce((s, z) => s + z.affectedPopulation, 0);
    const output: DamageOutput = {
      buildings,
      roads,
      floodedAreaM2,
      affectedPopulation,
      counts,
    };
    const explanation = await context.explanation('damage', {
      buildings: buildings.length,
      destroyed: counts.Destroyed,
      roads: roads.length,
      blocked: roads.filter((r) => r.condition === 'Blocked').length,
      area: (floodedAreaM2 / 1e6).toFixed(2),
      people: affectedPopulation,
    });
    return { output, explanation, confidence: c.satelliteAfter && c.satelliteBefore ? 0.88 : 0.68 };
  },
};

function escalate(level: DamageLevel): DamageLevel {
  const order: DamageLevel[] = ['No', 'Minor', 'Major', 'Destroyed'];
  return order[Math.min(order.length - 1, order.indexOf(level) + 1)];
}
