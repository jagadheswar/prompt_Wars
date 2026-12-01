/** Domain-wide types for the disaster-response simulation. */

export type DisasterType = 'Flood' | 'Earthquake' | 'Cyclone';
export type DetectedClass = 'Person' | 'Vehicle' | 'Building' | 'Affected Area';
export type DamageLevel = 'No' | 'Minor' | 'Major' | 'Destroyed';
export type RoadCondition = 'Passable' | 'Degraded' | 'Blocked';
export type ResourceKind = 'ambulances' | 'boats' | 'rescueTeams' | 'reliefTrucks';

export interface ResourceCounts {
  ambulances: number;
  boats: number;
  rescueTeams: number;
  reliefTrucks: number;
}

export interface ScenarioConfig {
  disasterType: DisasterType;
  severity: number; // 1..10
  seed: number;
  areaKm2: number;
  buildings: number;
  people: number;
  vehicles: number;
  altitude: number; // metres AGL
  gnssNoise: number; // metres (1 sigma)
  yaw: number; // degrees
  pitch: number; // degrees
  roll: number; // degrees
  focalLength: number; // mm
  sensorWidth: number; // mm
  sensorHeight: number; // mm
  imageWidth: number; // px
  imageHeight: number; // px
  distortionK1: number;
  satelliteBefore: boolean;
  satelliteAfter: boolean;
  sar: boolean;
  roadNetwork: boolean;
  populationDensity: boolean;
  criticalFacilities: boolean;
  resources: ResourceCounts;
  originLat: number;
  originLon: number;
}

export interface WorldPoint {
  /** East, metres from scenario origin */
  e: number;
  /** North, metres from scenario origin */
  n: number;
}

export interface LatLon {
  lat: number;
  lon: number;
}

export interface UavPose extends LatLon {
  /** metres above the local ground plane */
  alt: number;
  yaw: number; // radians
  pitch: number; // radians
  roll: number; // radians
  t: number; // 0..1 along the flight
}

export interface CameraIntrinsics {
  fx: number;
  fy: number;
  cx: number;
  cy: number;
  width: number;
  height: number;
}

export interface BuildingTruth {
  id: string;
  world: WorldPoint;
  lat: number;
  lon: number;
  widthM: number;
  lengthM: number;
  zoneId: string;
  changeScore: number; // 0 unchanged .. 1 total change
  damageLevel: DamageLevel;
  occupants: number;
}

export interface GroundTruthObject {
  id: string;
  className: DetectedClass;
  world: WorldPoint;
  lat: number;
  lon: number;
  widthM: number;
  heightM: number;
  zoneId: string;
  damageLevel: DamageLevel;
  buildingId?: string;
}

export interface RoadSegment {
  id: string;
  from: WorldPoint;
  to: WorldPoint;
  lengthM: number;
  condition: RoadCondition;
  changeScore: number;
  zoneId: string;
}

export interface Facility {
  id: string;
  name: string;
  type: 'Hospital' | 'Shelter';
  world: WorldPoint;
  lat: number;
  lon: number;
  zoneId: string;
  capacity: number;
}

export interface Zone {
  id: string;
  name: string;
  center: WorldPoint;
  bounds: { minE: number; maxE: number; minN: number; maxN: number };
  population: number;
  vulnerability: number; // 0..1
  buildingIds: string[];
  affectedPopulation: number;
}

export interface Scenario {
  config: ScenarioConfig;
  origin: LatLon;
  areaSideM: number;
  objects: GroundTruthObject[];
  buildings: BuildingTruth[];
  roads: RoadSegment[];
  zones: Zone[];
  facilities: Facility[];
  frames: UavPose[];
  floodedPolygon: WorldPoint[];
  hazardCenter: WorldPoint;
  frameRate: number;
}

export interface BBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Detection {
  id: string;
  className: DetectedClass;
  confidence: number;
  bbox: BBox;
  frame: number;
  timestampSec: number;
  /** ground-truth link used only for offline evaluation (never exported) */
  objectId?: string;
  lat?: number;
  lon?: number;
  estimatedErrorM?: number;
  damageLevel?: DamageLevel;
  zoneId?: string;
}

export interface ErrorStats {
  count: number;
  mean: number;
  median: number;
  rmse: number;
  p90: number;
  max: number;
  pass: boolean;
}

export interface SweepPoint {
  value: number;
  meanError: number;
}

export interface FusionOutput {
  sources: { key: string; label: string; available: boolean; detail: string }[];
  gaps: string[];
  conflicts: string[];
  quality: number;
}

export interface InterpretationOutput {
  detections: Detection[];
  framesSampled: number;
  trueObjects: number;
  missed: number;
  falsePositives: number;
  meanConfidence: number;
}

export interface GeorefOutput {
  detections: Detection[];
  stats: ErrorStats;
  histogram: { bin: string; count: number }[];
  scatter: { id: string; estimated: LatLon; truth: LatLon; errorM: number }[];
  altitudeSweep: SweepPoint[];
  gnssSweep: SweepPoint[];
  attitudeNoiseDeg: number;
  gnssNoiseM: number;
}

export interface DamageOutput {
  buildings: (BuildingTruth & { zoneId: string })[];
  roads: RoadSegment[];
  floodedAreaM2: number;
  affectedPopulation: number;
  counts: Record<DamageLevel, number>;
}

export interface GraphNode {
  id: string;
  world: WorldPoint;
}

export interface GraphEdge {
  id: string;
  from: string;
  to: string;
  lengthM: number;
  condition: RoadCondition;
}

export interface RoadGraph {
  nodes: Record<string, GraphNode>;
  edges: GraphEdge[];
  adjacency: Record<string, { to: string; edge: GraphEdge }[]>;
}

export interface Route {
  nodeIds: string[];
  edgeIds: string[];
  distanceM: number;
  travelSec: number;
}

export interface ZoneSpatial {
  zoneId: string;
  nearestFacilityId: string | null;
  nearestFacilityM: number | null;
  travelSecToFacility: number | null;
  accessibility: number; // 0..1 (1 = fully accessible)
  isolated: boolean;
  passableEdges: number;
  blockedEdges: number;
}

export interface SpatialOutput {
  graph: RoadGraph;
  zones: ZoneSpatial[];
  isolatedZones: string[];
  depotNodeId: string;
}

export interface RiskWeights {
  damage: number;
  population: number;
  vulnerability: number;
  accessibility: number;
  persons: number;
}

export interface ZoneRisk {
  zoneId: string;
  score: number;
  breakdown: { key: keyof RiskWeights; label: string; raw: number; weighted: number }[];
  personsDetected: number;
  dominantDriver: string;
}

export interface PrioritisationOutput {
  zones: ZoneRisk[];
  weights: RiskWeights;
}

export interface Allocation {
  id: string;
  zoneId: string;
  resource: ResourceKind;
  units: number;
  route: Route | null;
  etaMin: number;
  reason: string;
  rank: number;
}

export interface PlanningOutput {
  allocations: Allocation[];
  unmetZones: string[];
  remaining: ResourceCounts;
  totalTravelM: number;
}

export interface RiskItem {
  id: string;
  severity: 'Low' | 'Med' | 'High';
  category: string;
  cause: string;
  fix: string;
  detail: string;
}

export interface QAOutput {
  risks: RiskItem[];
  overall: 'GO' | 'CAUTION' | 'NO-GO';
  checks: { label: string; ok: boolean; detail: string }[];
}

export type AgentId =
  | 'fusion'
  | 'interpretation'
  | 'georeferencing'
  | 'damage'
  | 'spatial'
  | 'prioritisation'
  | 'planning'
  | 'qa';

export interface AgentOutputMap {
  fusion: FusionOutput;
  interpretation: InterpretationOutput;
  georeferencing: GeorefOutput;
  damage: DamageOutput;
  spatial: SpatialOutput;
  prioritisation: PrioritisationOutput;
  planning: PlanningOutput;
  qa: QAOutput;
}

export type PipelineResults = Partial<AgentOutputMap>;

export interface AgentMessage {
  id: string;
  from: string;
  to: string;
  topic: string;
  detail: string;
  at: number;
}

export interface AgentStatusRecord {
  status: 'idle' | 'running' | 'done' | 'error';
  confidence: number;
  inputs: string[];
  explanation: string;
  durationMs: number;
  error?: string;
}

export type AgentStatusMap = Record<AgentId, AgentStatusRecord>;

export interface PipelineContext {
  scenario: Scenario;
  config: ScenarioConfig;
  edgeMode: boolean;
  weights: RiskWeights;
  results: PipelineResults;
  explanation: (key: string, facts: Record<string, string | number>) => Promise<string>;
  messages: AgentMessage[];
}
