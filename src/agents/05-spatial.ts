import type { Agent, AgentResult } from './types';
import type { PipelineContext, SpatialOutput, ZoneSpatial } from '../types';
import { buildRoadGraph, findRoute, nearestNode, travelTimeSec } from '../geo/routing';
import { distance2D } from '../geo/geodesy';

export const spatialAgent: Agent<'spatial'> = {
  id: 'spatial',
  title: 'Spatial Reasoning Agent',
  inputs: (c) => [
    `${c.results.damage?.roads.length ?? c.scenario.roads.length} road segments`,
    `${c.scenario.facilities.length} facilities, ${c.scenario.zones.length} zones`,
  ],
  async run(context: PipelineContext): Promise<AgentResult<'spatial'>> {
    const roads = context.results.damage?.roads ?? context.scenario.roads;
    const graph = buildRoadGraph(roads);
    const facilities = context.scenario.facilities;
    const depotWorld = facilities[0]?.world ?? { e: 0, n: 0 };
    const depotNodeId = nearestNode(graph, depotWorld) ?? Object.keys(graph.nodes)[0] ?? '';
    const depotNode = graph.nodes[depotNodeId];

    const zones: ZoneSpatial[] = context.scenario.zones.map((zone) => {
      let nearestFacilityId: string | null = null;
      let nearestFacilityM: number | null = null;
      let minTravel: number | null = null;
      for (const f of facilities) {
        const facilityNode = nearestNode(graph, f.world);
        const zoneNode = nearestNode(graph, zone.center);
        if (!facilityNode || !zoneNode) continue;
        const route = findRoute(graph, zoneNode, facilityNode);
        const d = distance2D(f.world, zone.center);
        if (nearestFacilityM === null || d < nearestFacilityM) {
          nearestFacilityId = f.id;
          nearestFacilityM = d;
        }
        if (route && (minTravel === null || route.travelSec < minTravel)) minTravel = route.travelSec;
      }
      const zoneNode = nearestNode(graph, zone.center);
      const edgesNear = graph.edges.filter((e) => {
        const a = graph.nodes[e.from]?.world;
        const b = graph.nodes[e.to]?.world;
        return a && b && distance2D(a, zone.center) < context.scenario.areaSideM / 3;
      });
      const blockedCount = roads.filter(
        (r) => r.condition === 'Blocked' && distance2D(r.from, zone.center) < context.scenario.areaSideM / 3,
      ).length;
      const passable = edgesNear.length;
      const ratio = passable + blockedCount > 0 ? passable / (passable + blockedCount) : 0;
      const routeToDepot = zoneNode && depotNode ? findRoute(graph, zoneNode, depotNode.id) : null;
      const isolated = routeToDepot === null && facilities.length > 0 && graph.edges.length > 0;
      const baseAccessibility = isolated ? 0 : 1 / (1 + (minTravel ?? 0) / 420);
      const accessibility = Math.max(0, Math.min(1, baseAccessibility * (0.45 + 0.55 * ratio)));
      if (zoneNode && !routeToDepot && depotNode) {
        // Off-graph last mile: estimate walking time to nearest connected node.
        const walkSec = distance2D(zone.center, depotNode.world) / 1.3;
        minTravel = (minTravel ?? 0) + walkSec;
      }
      return {
        zoneId: zone.id,
        nearestFacilityId,
        nearestFacilityM,
        travelSecToFacility: minTravel === null ? null : minTravel + travelTimeSec(200, 'Degraded'),
        accessibility,
        isolated,
        passableEdges: passable,
        blockedEdges: blockedCount,
      };
    });

    const isolatedZones = zones.filter((z) => z.isolated).map((z) => z.zoneId);
    const meanAccessibility = zones.length
      ? zones.reduce((s, z) => s + z.accessibility, 0) / zones.length
      : 0;
    const output: SpatialOutput = { graph, zones, isolatedZones, depotNodeId };
    const explanation = await context.explanation('spatial', {
      nodes: Object.keys(graph.nodes).length,
      edges: graph.edges.length,
      isolated: isolatedZones.length,
      accessibility: meanAccessibility.toFixed(2),
    });
    return { output, explanation, confidence: roads.length ? 0.86 : 0.5 };
  },
};
