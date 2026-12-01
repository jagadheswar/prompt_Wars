import type { Agent, AgentResult } from './types';
import type { Allocation, PlanningOutput, PipelineContext, ResourceCounts, ResourceKind } from '../types';
import { findRoute, nearestNode } from '../geo/routing';
import { distance2D, pointInPolygon } from '../geo/geodesy';
import { PREP_TIME_MIN } from '../utils/constants';

const RESOURCE_LABELS: Record<ResourceKind, string> = {
  ambulances: 'Ambulance',
  boats: 'Rescue boat',
  rescueTeams: 'Rescue team',
  reliefTrucks: 'Relief truck',
};

/** Greedy assignment: highest-risk zone first, best matching available resource. */
export function planResponse(context: PipelineContext): PlanningOutput {
  const zones = [...(context.results.prioritisation?.zones ?? [])];
  const spatial = context.results.spatial;
  const graph = spatial?.graph;
  const remaining: ResourceCounts = { ...context.config.resources };
  const allocations: Allocation[] = [];
  const unmetZones: string[] = [];
  let totalTravelM = 0;

  const depotNodeId = spatial?.depotNodeId ?? '';
  const depot = graph?.nodes[depotNodeId];

  zones.forEach((zone, rank) => {
    const scenarioZone = context.scenario.zones.find((z) => z.id === zone.zoneId);
    if (!scenarioZone) return;
    const inHazard = pointInPolygon(scenarioZone.center, context.scenario.floodedPolygon);
    const flooded = context.config.disasterType !== 'Earthquake' && inHazard;
    const preferred: ResourceKind[] = flooded
      ? ['boats', 'rescueTeams', 'reliefTrucks', 'ambulances']
      : zone.personsDetected > 2
        ? ['ambulances', 'rescueTeams', 'reliefTrucks', 'boats']
        : (zone.breakdown.find((b) => b.key === 'damage')?.weighted ?? 0) > 0.15
          ? ['rescueTeams', 'ambulances', 'reliefTrucks', 'boats']
          : ['reliefTrucks', 'rescueTeams', 'ambulances', 'boats'];
    const chosen = preferred.find((r) => remaining[r] > 0);
    if (!chosen) {
      unmetZones.push(zone.zoneId);
      return;
    }
    const demand = Math.max(1, Math.round(zone.score / 28));
    const units = Math.min(remaining[chosen], demand);
    remaining[chosen] -= units;

    let route = null;
    let approachM = distance2D(scenarioZone.center, depot?.world ?? { e: 0, n: 0 });
    if (graph && depot) {
      const zoneNode = nearestNode(graph, scenarioZone.center);
      if (zoneNode) {
        route = findRoute(graph, depotNodeId, zoneNode);
        if (route) approachM = route.distanceM + distance2D(graph.nodes[zoneNode].world, scenarioZone.center);
      }
    }
    const etaMin = PREP_TIME_MIN + approachM / 80 + (route ? route.travelSec / 60 : 0);
    totalTravelM += approachM;
    const reason = `${zone.zoneId} risk ${zone.score} (${zone.dominantDriver}); ${flooded ? 'hazard footprint indicates water access' : zone.personsDetected > 2 ? 'person clusters need medical triage' : 'structural damage requires search and rescue'}${route ? `; route via ${route.nodeIds.length} road nodes` : '; NO ROAD ROUTE — air/boat insertion required'}.`;
    allocations.push({
      id: `AL-${String(rank + 1).padStart(2, '0')}`,
      zoneId: zone.zoneId,
      resource: chosen,
      units,
      route,
      etaMin: Number(etaMin.toFixed(1)),
      reason,
      rank: rank + 1,
    });

    if (units < demand && Object.values(remaining).every((n) => n === 0)) unmetZones.push(zone.zoneId);
  });

  return { allocations, unmetZones, remaining, totalTravelM };
}

export const planningAgent: Agent<'planning'> = {
  id: 'planning',
  title: 'Response Planning Agent',
  inputs: (c) => [
    `${c.results.prioritisation?.zones.length ?? 0} prioritised zones`,
    `Resources: ${Object.entries(c.config.resources).map(([k, v]) => `${k}=${v}`).join(', ')}`,
  ],
  async run(context: PipelineContext): Promise<AgentResult<'planning'>> {
    const output = planResponse(context);
    const units = output.allocations.reduce((s, a) => s + a.units, 0);
    const explanation = await context.explanation('planning', {
      units,
      zones: context.scenario.zones.length,
      allocations: output.allocations.length,
      unmet: output.unmetZones.length,
      distance: (output.totalTravelM / 1000).toFixed(1),
    });
    return { output, explanation, confidence: output.unmetZones.length ? 0.74 : 0.91 };
  },
};

export const resourceLabel = (kind: ResourceKind): string => RESOURCE_LABELS[kind];
