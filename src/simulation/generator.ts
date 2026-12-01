/**
 * Deterministic scenario generator.
 *
 * Everything (ground truth object positions, damage, road conditions, UAV flight
 * path, injected noise streams) is derived from `config.seed` so the same input
 * always yields exactly the same scenario — essential for repeatable evaluation.
 */
import type {
  BuildingTruth,
  DamageLevel,
  Facility,
  GroundTruthObject,
  RoadSegment,
  Scenario,
  ScenarioConfig,
  UavPose,
  WorldPoint,
  Zone,
} from '../types';
import { CRITICAL_FACILITY_COUNT, FRAME_COUNT, FRAME_RATE } from '../utils/constants';

/** Real localities inside the Guwahati response area, mapped to the 3x3 grid. */
const LOCALITY_NAMES = [
  'Amingaon', 'North Guwahati', 'Chandmari',
  'Kahilipara', 'Paltan Bazar', 'Uzan Bazar',
  'Beltola', 'Dispur', 'Guwahati Central',
];

const FACILITY_NAMES = [
  'Guwahati Medical College Hospital',
  'Dispur Civil Hospital',
  'Paltan Bazar Relief Camp',
  'Beltola Community Shelter',
  'Amingaon School Shelter',
];
import { distance2D, enuToLatLon } from '../geo/geodesy';
import { gaussian, hashSeed, intRange, mulberry32, pick, range, type Rng } from './random';

function damageFromScore(score: number): DamageLevel {
  if (score < 0.15) return 'No';
  if (score < 0.4) return 'Minor';
  if (score < 0.7) return 'Major';
  return 'Destroyed';
}

function zoneIdAt(p: WorldPoint, side: number): string {
  const col = Math.min(2, Math.max(0, Math.floor(((p.e + side / 2) / side) * 3)));
  const row = Math.min(2, Math.max(0, Math.floor(((p.n + side / 2) / side) * 3)));
  return `Z${row + 1}${col + 1}`;
}

/** Generate a full, self-consistent scenario (including hidden ground truth). */
export function generateScenario(config: ScenarioConfig): Scenario {
  const rng = mulberry32(hashSeed(config.seed));
  const origin = { lat: config.originLat, lon: config.originLon };
  const side = Math.sqrt(config.areaKm2 * 1_000_000);
  const severity = Math.min(10, Math.max(1, config.severity));
  const hazardCenter: WorldPoint = { e: range(rng, -side * 0.2, side * 0.2), n: range(rng, -side * 0.2, side * 0.2) };
  const hazardRadius = side * (0.12 + severity * 0.035);

  // 3x3 operational zones.
  const zones: Zone[] = [];
  const cell = side / 3;
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      const minE = -side / 2 + col * cell;
      const minN = -side / 2 + row * cell;
      const center = { e: minE + cell / 2, n: minN + cell / 2 };
      const distanceFactor = Math.exp(-distance2D(center, hazardCenter) / hazardRadius);
      const population = Math.round(config.people / 9 + gaussian(rng, config.people / 60));
      zones.push({
        id: `Z${row + 1}${col + 1}`,
        name: LOCALITY_NAMES[row * 3 + col],
        center,
        bounds: { minE, maxE: minE + cell, minN, maxN: minN + cell },
        population: Math.max(0, population),
        vulnerability: Math.min(1, Math.max(0.05, 0.2 + distanceFactor * (severity / 10) * 0.7 + rng() * 0.1)),
        buildingIds: [],
        affectedPopulation: 0,
      });
    }
  }

  // Buildings with real change scores derived from distance to hazard and severity.
  const buildings: BuildingTruth[] = [];
  for (let i = 0; i < config.buildings; i += 1) {
    const world: WorldPoint = { e: range(rng, -side * 0.47, side * 0.47), n: range(rng, -side * 0.47, side * 0.47) };
    const zoneId = zoneIdAt(world, side);
    const distFactor = Math.exp(-distance2D(world, hazardCenter) / hazardRadius);
    const changeScore = Math.min(
      1,
      Math.max(0, (severity / 10) * distFactor * 1.35 + gaussian(rng, 0.09)),
    );
    const b: BuildingTruth = {
      id: `B-${String(i + 1).padStart(4, '0')}`,
      world,
      lat: enuToLatLon(origin, world.e, world.n).lat,
      lon: enuToLatLon(origin, world.e, world.n).lon,
      widthM: range(rng, 9, 26),
      lengthM: range(rng, 9, 30),
      zoneId,
      changeScore,
      damageLevel: damageFromScore(changeScore),
      occupants: intRange(rng, 2, 18),
    };
    buildings.push(b);
    zones.find((z) => z.id === zoneId)?.buildingIds.push(b.id);
  }

  zones.forEach((zone) => {
    zone.affectedPopulation = Math.round(
      zone.population * (0.05 + (severity / 10) * zone.vulnerability * 0.6),
    );
  });

  // Detection targets: people clusters, vehicles, a few affected-area markers.
  const objects: GroundTruthObject[] = [];
  const personCount = config.people === 0
    ? 0
    : Math.min(70, Math.max(3, Math.round(config.people / 700)));
  for (let i = 0; i < personCount; i += 1) {
    const host = pick(rng, buildings);
    const world = host
      ? { e: host.world.e + gaussian(rng, side * 0.02), n: host.world.n + gaussian(rng, side * 0.02) }
      : { e: range(rng, -side * 0.45, side * 0.45), n: range(rng, -side * 0.45, side * 0.45) };
    const ll = enuToLatLon(origin, world.e, world.n);
    objects.push({
      id: `P-${String(i + 1).padStart(4, '0')}`,
      className: 'Person',
      world,
      lat: ll.lat,
      lon: ll.lon,
      widthM: 1.6,
      heightM: 1.9,
      zoneId: zoneIdAt(world, side),
      damageLevel: 'No',
    });
  }
  for (let i = 0; i < config.vehicles; i += 1) {
    const world: WorldPoint = { e: range(rng, -side * 0.46, side * 0.46), n: range(rng, -side * 0.46, side * 0.46) };
    const ll = enuToLatLon(origin, world.e, world.n);
    objects.push({
      id: `V-${String(i + 1).padStart(4, '0')}`,
      className: 'Vehicle',
      world,
      lat: ll.lat,
      lon: ll.lon,
      widthM: 3.2,
      heightM: 4.6,
      zoneId: zoneIdAt(world, side),
      damageLevel: 'No',
    });
  }
  buildings.forEach((b) => {
    objects.push({
      id: b.id,
      className: 'Building',
      world: b.world,
      lat: b.lat,
      lon: b.lon,
      widthM: b.widthM,
      heightM: b.lengthM,
      zoneId: b.zoneId,
      damageLevel: b.damageLevel,
      buildingId: b.id,
    });
  });
  // With no exposed assets at all there is nothing to mark as an affected area.
  const affectedCount = config.buildings + personCount + config.vehicles === 0
    ? 0
    : 2 + Math.round(severity / 3);
  for (let i = 0; i < affectedCount; i += 1) {
    const angle = (i / affectedCount) * Math.PI * 2 + rng();
    const radius = hazardRadius * range(rng, 0.15, 0.65);
    const world = { e: hazardCenter.e + Math.cos(angle) * radius, n: hazardCenter.n + Math.sin(angle) * radius };
    const ll = enuToLatLon(origin, world.e, world.n);
    objects.push({
      id: `A-${String(i + 1).padStart(3, '0')}`,
      className: 'Affected Area',
      world,
      lat: ll.lat,
      lon: ll.lon,
      widthM: range(rng, 30, 80),
      heightM: range(rng, 30, 80),
      zoneId: zoneIdAt(world, side),
      damageLevel: severity > 6 ? 'Major' : 'Minor',
    });
  }

  // Road grid (6x6 nodes). Conditions degrade toward the hazard centre.
  const roads: RoadSegment[] = [];
  const grid = 6;
  const step = side / (grid - 1);
  const node = (i: number, j: number): WorldPoint => ({
    e: -side / 2 + i * step,
    n: -side / 2 + j * step,
  });
  let roadIndex = 0;
  for (let i = 0; i < grid; i += 1) {
    for (let j = 0; j < grid; j += 1) {
      const a = node(i, j);
      if (i < grid - 1) roads.push(makeRoad(++roadIndex, a, node(i + 1, j), hazardCenter, hazardRadius, severity, rng, side));
      if (j < grid - 1) roads.push(makeRoad(++roadIndex, a, node(i, j + 1), hazardCenter, hazardRadius, severity, rng, side));
    }
  }

  // Facilities (hospitals + shelters) placed in distinct zones.
  const facilities: Facility[] = [];
  const shuffledZones = [...zones].sort(() => rng() - 0.5);
  const totalFacilities = config.criticalFacilities
    ? CRITICAL_FACILITY_COUNT.hospitals + CRITICAL_FACILITY_COUNT.shelters
    : 0;
  for (let i = 0; i < totalFacilities; i += 1) {
    const zone = shuffledZones[i % shuffledZones.length];
    const world = {
      e: zone.center.e + range(rng, -cell * 0.25, cell * 0.25),
      n: zone.center.n + range(rng, -cell * 0.25, cell * 0.25),
    };
    const ll = enuToLatLon(origin, world.e, world.n);
    const type = i < CRITICAL_FACILITY_COUNT.hospitals ? 'Hospital' : 'Shelter';
    facilities.push({
      id: `F-${i + 1}`,
      name: FACILITY_NAMES[i] ?? `${type} ${String.fromCharCode(65 + i)}`,
      type,
      world,
      lat: ll.lat,
      lon: ll.lon,
      zoneId: zone.id,
      capacity: intRange(rng, 40, 300),
    });
  }

  // Lawnmower flight path with deterministic GNSS/attitude noise streams.
  const frames: UavPose[] = [];
  const rows = 4;
  const cols = Math.ceil(FRAME_COUNT / rows);
  for (let i = 0; i < FRAME_COUNT; i += 1) {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const e = -side * 0.38 + (col / (cols - 1)) * side * 0.76;
    const n = -side * 0.38 + (row / (rows - 1)) * side * 0.76 + (row % 2 ? side * 0.02 : 0);
    const ll = enuToLatLon(origin, e, n);
    const poseRng = mulberry32(hashSeed(`${config.seed}-pose-${i}`));
    frames.push({
      ...ll,
      alt: config.altitude + gaussian(poseRng, config.altitude * 0.01),
      yaw: ((config.yaw + (row % 2 ? 180 : 0) + col * 1.5) * Math.PI) / 180,
      pitch: (config.pitch * Math.PI) / 180,
      roll: (config.roll * Math.PI) / 180,
      t: i / (FRAME_COUNT - 1),
    });
  }

  // Hazard polygon for map overlay + flooded-area computation.
  const floodedPolygon: WorldPoint[] = [];
  const polygonPoints = 22;
  const radiusScale = config.disasterType === 'Earthquake' ? 0.08 : 0.12 + severity * 0.028;
  for (let i = 0; i < polygonPoints; i += 1) {
    const angle = (i / polygonPoints) * Math.PI * 2;
    const r = side * radiusScale * range(rng, 0.78, 1.18);
    floodedPolygon.push({
      e: hazardCenter.e + Math.cos(angle) * r,
      n: hazardCenter.n + Math.sin(angle) * r * (config.disasterType === 'Cyclone' ? 0.8 : 1),
    });
  }

  return {
    config,
    origin,
    areaSideM: side,
    objects,
    buildings,
    roads,
    zones,
    facilities,
    frames,
    floodedPolygon,
    hazardCenter,
    frameRate: FRAME_RATE,
  };
}

function makeRoad(
  index: number,
  from: WorldPoint,
  to: WorldPoint,
  hazard: WorldPoint,
  radius: number,
  severity: number,
  rng: Rng,
  side: number,
): RoadSegment {
  const mid = { e: (from.e + to.e) / 2, n: (from.n + to.n) / 2 };
  const proximity = Math.exp(-distance2D(mid, hazard) / radius);
  const score = Math.min(1, (severity / 10) * proximity * 1.3 + gaussian(rng, 0.1));
  const condition = score > 0.72 ? 'Blocked' : score > 0.38 ? 'Degraded' : 'Passable';
  return {
    id: `R-${String(index).padStart(3, '0')}`,
    from,
    to,
    lengthM: distance2D(from, to),
    condition,
    changeScore: score,
    zoneId: zoneIdAt(mid, side),
  };
}
