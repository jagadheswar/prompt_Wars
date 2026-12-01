/**
 * Road-graph construction and shortest-path routing.
 * Blocked segments are removed from the graph entirely so Dijkstra/A* can
 * never traverse them; degraded segments cost more time.
 */
import type { RoadCondition, RoadGraph, RoadSegment, Route, WorldPoint } from '../types';
import { DEGRADED_SPEED_FACTOR, PASSABLE_SPEED_MPS } from '../utils/constants';
import { distance2D } from './geodesy';

const nodeKey = (p: WorldPoint): string =>
  `${Math.round(p.e * 100) / 100}:${Math.round(p.n * 100) / 100}`;

export function buildRoadGraph(roads: RoadSegment[]): RoadGraph {
  const nodes: RoadGraph['nodes'] = {};
  const edges: RoadGraph['edges'] = [];
  const adjacency: RoadGraph['adjacency'] = {};

  const ensure = (p: WorldPoint): string => {
    const id = nodeKey(p);
    if (!nodes[id]) {
      nodes[id] = { id, world: p };
      adjacency[id] = [];
    }
    return id;
  };

  roads.forEach((road) => {
    if (road.condition === 'Blocked') return; // hard exclusion
    const from = ensure(road.from);
    const to = ensure(road.to);
    const edge = {
      id: road.id,
      from,
      to,
      lengthM: road.lengthM || distance2D(road.from, road.to),
      condition: road.condition,
    };
    edges.push(edge);
    adjacency[from].push({ to, edge });
    adjacency[to].push({ to: from, edge });
  });

  return { nodes, edges, adjacency };
}

export const travelTimeSec = (lengthM: number, condition: RoadCondition): number =>
  lengthM / (PASSABLE_SPEED_MPS * (condition === 'Degraded' ? DEGRADED_SPEED_FACTOR : 1));

/** Dijkstra (A* when a goal heuristic is supplied). Blocked roads are absent. */
export function findRoute(
  graph: RoadGraph,
  startId: string,
  goalId: string,
): Route | null {
  if (!graph.nodes[startId] || !graph.nodes[goalId]) return null;
  if (startId === goalId) return { nodeIds: [startId], edgeIds: [], distanceM: 0, travelSec: 0 };

  const dist: Record<string, number> = { [startId]: 0 };
  const prev: Record<string, { node: string; edge: RoadGraph['edges'][number] }> = {};
  const visited = new Set<string>();
  const goal = graph.nodes[goalId].world;

  // Small graphs (<100 nodes): linear min extraction is simpler and deterministic.
  while (visited.size < Object.keys(graph.nodes).length) {
    let current: string | null = null;
    let best = Infinity;
    for (const id of Object.keys(dist)) {
      if (visited.has(id)) continue;
      const heuristic = distance2D(graph.nodes[id].world, goal) / PASSABLE_SPEED_MPS;
      const score = dist[id] + heuristic; // A* heuristic (admissible)
      if (score < best) {
        best = score;
        current = id;
      }
    }
    if (current === null) break;
    if (current === goalId) break;
    visited.add(current);
    for (const { to, edge } of graph.adjacency[current] ?? []) {
      if (visited.has(to)) continue;
      const candidate = dist[current] + travelTimeSec(edge.lengthM, edge.condition);
      if (candidate < (dist[to] ?? Infinity)) {
        dist[to] = candidate;
        prev[to] = { node: current, edge };
      }
    }
  }

  if (prev[goalId] === undefined) return null;
  const nodeIds = [goalId];
  const edgeIds: string[] = [];
  let cursor = goalId;
  while (cursor !== startId) {
    const step = prev[cursor];
    if (!step) return null;
    edgeIds.unshift(step.edge.id);
    nodeIds.unshift(step.node);
    cursor = step.node;
  }
  const edges = edgeIds
    .map((id) => graph.edges.find((e) => e.id === id))
    .filter((e): e is RoadGraph['edges'][number] => Boolean(e));
  return {
    nodeIds,
    edgeIds,
    distanceM: edges.reduce((sum, e) => sum + e.lengthM, 0),
    travelSec: edges.reduce((sum, e) => sum + travelTimeSec(e.lengthM, e.condition), 0),
  };
}

/** Nearest graph node to a world point (graph is a few dozen nodes). */
export function nearestNode(graph: RoadGraph, point: WorldPoint): string | null {
  let best: string | null = null;
  let bestD = Infinity;
  for (const node of Object.values(graph.nodes)) {
    const d = distance2D(node.world, point);
    if (d < bestD) {
      bestD = d;
      best = node.id;
    }
  }
  return best;
}
